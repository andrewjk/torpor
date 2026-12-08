// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { mount, t_add_element, unmount } from "@torpor/view";
import { initHistory, pushEntry, undoPopstate } from "../src/nav/history";
import { afterNavigate, beforeNavigate, runBeforeNavigate } from "../src/nav/lifecycle";
import navigate from "../src/nav/navigate";
import $page from "../src/state/$page";
import client from "../src/state/client";
import Router from "../src/site/Router";
import type ManifestRoute from "../src/types/ManifestRoute";
import type PageNavigation from "../src/types/PageNavigation";
import { PAGE_ROUTE } from "../src/types/RouteType";

function page(text: string) {
	return (_props: any, _context: any, _slots: any, parent: ParentNode, anchor: Node | null) => {
		const p = parent.ownerDocument!.createElement("p");
		p.textContent = text;
		t_add_element(p, parent, anchor);
	};
}

const routes: ManifestRoute[] = [
	{
		path: "/one",
		type: PAGE_ROUTE,
		endPoint: () => Promise.resolve({ default: { component: page("one") } }),
		subFolder: undefined,
	},
	{
		path: "/two",
		type: PAGE_ROUTE,
		endPoint: () => Promise.resolve({ default: { component: page("two") } }),
		subFolder: undefined,
	},
	{
		path: "/server-only",
		type: PAGE_ROUTE,
		endPoint: () => Promise.resolve({ default: {} }),
		subFolder: undefined,
	},
];

const removers: (() => void)[] = [];

beforeEach(async () => {
	client.router = new Router();
	client.router.addPages(routes);
	client.layoutStack = [];
	client.prefetchedData = {};
	client.prefetchedServerData = {};
	client.viewTransitions = false;
	document.body.innerHTML = '<div id="app"></div>';
	vi.spyOn(window, "scrollTo").mockImplementation(() => {});
	await navigate(new URL("http://localhost/one"));
});

afterEach(() => {
	for (const remove of removers.splice(0)) remove();
});

function text() {
	return document.querySelector("#app")!.textContent;
}

test("$page.navigating holds the navigation while it's in flight", async () => {
	expect($page.navigating).toBeNull();

	const result = navigate(new URL("http://localhost/two"), false, "goto");
	expect($page.navigating?.from?.pathname).toBe("/one");
	expect($page.navigating?.to?.pathname).toBe("/two");
	expect($page.navigating?.type).toBe("goto");

	expect(await result).toEqual({ type: "rendered" });
	expect($page.navigating).toBeNull();
	expect(text()).toBe("two");
});

test("$page.navigating is cleared when a navigation doesn't render", async () => {
	const result = navigate(new URL("http://localhost/server-only"));
	expect($page.navigating).not.toBeNull();
	expect(await result).toEqual({ type: "server-only" });
	expect($page.navigating).toBeNull();
});

test("a newer navigation takes over $page.navigating", async () => {
	const first = navigate(new URL("http://localhost/two"));
	const second = navigate(new URL("http://localhost/one"), false, "goto");
	expect($page.navigating?.to?.pathname).toBe("/one");

	expect(await first).toEqual({ type: "superseded" });
	expect(await second).toEqual({ type: "rendered" });
	expect($page.navigating).toBeNull();
});

test("a beforeNavigate handler can cancel a navigation", async () => {
	const seen: PageNavigation[] = [];
	removers.push(
		beforeNavigate((navigation) => {
			seen.push({ from: navigation.from, to: navigation.to, type: navigation.type });
			navigation.cancel();
		}),
	);

	expect(await navigate(new URL("http://localhost/two"))).toEqual({ type: "cancelled" });
	expect(text()).toBe("one");
	expect($page.navigating).toBeNull();
	expect($page.url.pathname).toBe("/one");
	expect(seen).toHaveLength(1);
	expect(seen[0].from?.pathname).toBe("/one");
	expect(seen[0].to?.pathname).toBe("/two");
	expect(seen[0].type).toBe("link");
});

test("the render after a form submission can't be cancelled", async () => {
	const handler = vi.fn((navigation) => navigation.cancel());
	removers.push(beforeNavigate(handler));

	expect(await navigate(new URL("http://localhost/two"), false, "form")).toEqual({
		type: "rendered",
	});
	expect(handler).not.toHaveBeenCalled();
});

test("afterNavigate handlers run once the page has rendered", async () => {
	const seen: { type: string; to?: string; text: string | null }[] = [];
	removers.push(
		afterNavigate((navigation) => {
			seen.push({ type: navigation.type, to: navigation.to?.pathname, text: text() });
		}),
	);

	await navigate(new URL("http://localhost/two"), false, "reload");
	expect(seen).toEqual([{ type: "reload", to: "/two", text: "two" }]);

	// Not for navigations that don't render
	await navigate(new URL("http://localhost/server-only"));
	expect(seen).toHaveLength(1);
});

test("a handler that's removed doesn't run", async () => {
	const handler = vi.fn();
	const remove = afterNavigate(handler);
	remove();
	await navigate(new URL("http://localhost/two"));
	expect(handler).not.toHaveBeenCalled();
});

test("a handler added by a component is removed with it", async () => {
	const handler = vi.fn();
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, () => {
		beforeNavigate(handler);
	});

	runBeforeNavigate({ from: null, to: null, type: "link" });
	expect(handler).toHaveBeenCalledTimes(1);

	unmount(container);
	runBeforeNavigate({ from: null, to: null, type: "link" });
	expect(handler).toHaveBeenCalledTimes(1);
});

test("a handler that throws doesn't stop the others or the navigation", async () => {
	const error = vi.spyOn(console, "error").mockImplementation(() => {});
	const handler = vi.fn();
	removers.push(
		afterNavigate(() => {
			throw new Error("oops");
		}),
		afterNavigate(handler),
	);

	expect(await navigate(new URL("http://localhost/two"))).toEqual({ type: "rendered" });
	expect(handler).toHaveBeenCalled();
	expect(error).toHaveBeenCalled();
	error.mockRestore();
});

test("history entries record their position, so a cancelled back/forward can be undone", () => {
	window.history.replaceState(null, "", "/one");
	initHistory();
	expect(window.history.state).toEqual({ index: 0 });

	pushEntry("/two");
	expect(window.history.state).toEqual({ index: 1, scroll: 0 });
	pushEntry("/three");
	expect(window.history.state).toEqual({ index: 2, scroll: 0 });

	// The back button went two entries back, and a handler cancelled it
	const go = vi.spyOn(window.history, "go").mockImplementation(() => {});
	window.history.replaceState({ index: 0 }, "", "/one");
	undoPopstate();
	expect(go).toHaveBeenCalledWith(2);
	go.mockRestore();
});
