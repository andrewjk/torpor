// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { t_add_element } from "@torpor/view";
import invalidate from "../src/nav/invalidate";
import { beforeNavigate } from "../src/nav/lifecycle";
import load from "../src/nav/load";
import navigate from "../src/nav/navigate";
import setSearch, { searchString } from "../src/nav/search";
import $page from "../src/state/$page";
import client from "../src/state/client";
import Router from "../src/site/Router";
import type ManifestRoute from "../src/types/ManifestRoute";
import { ERROR_ROUTE, PAGE_ROUTE } from "../src/types/RouteType";
import type { StandardSchemaV1 } from "../src/types/StandardSchema";

/** A numeric `page` param that defaults to 1; one that isn't a number is invalid. */
const searchSchema: StandardSchemaV1<Record<string, unknown>, { page: number }> = {
	"~standard": {
		version: 1,
		vendor: "test",
		validate: (value) => {
			const raw = (value as { page?: unknown }).page;
			if (raw === undefined) return { value: { page: 1 } };
			const page = Number(raw);
			if (Number.isNaN(page)) {
				return { issues: [{ message: "page must be a number", path: ["page"] }] };
			}
			return { value: { page } };
		},
		types: { input: undefined as any, output: undefined as any },
	},
};

function page(name: string) {
	return (props: any, _context: any, _slots: any, parent: ParentNode, anchor: Node | null) => {
		const p = parent.ownerDocument!.createElement("p");
		p.textContent = `${name} ${props.data?.loaded ?? ""}`.trim();
		t_add_element(p, parent, anchor);
	};
}

let loads: unknown[] = [];

function routes(staleTime: number): ManifestRoute[] {
	return [
		{
			path: "/posts",
			type: PAGE_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: {
						component: page("posts"),
						search: searchSchema,
						staleTime,
						load: (ev: { search: unknown }) => {
							loads.push(ev.search);
							return Response.json({ loaded: loads.length });
						},
					},
				}),
			subFolder: undefined,
		},
		{
			path: "/other",
			type: PAGE_ROUTE,
			endPoint: () => Promise.resolve({ default: { component: page("other") } }),
			subFolder: undefined,
		},
		{
			path: "/_error",
			type: ERROR_ROUTE,
			endPoint: () => Promise.resolve({ default: { component: page("error") } }),
			subFolder: undefined,
		},
	];
}

function setup(staleTime = 0) {
	client.router = new Router();
	client.router.addPages(routes(staleTime));
}

beforeEach(() => {
	loads = [];
	client.layoutStack = [];
	client.prefetchedData = {};
	client.prefetchedServerData = {};
	client.loadCache.clear();
	client.viewTransitions = false;
	document.body.innerHTML = '<div id="app"></div>';
	window.history.replaceState(null, "", "/");
	vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
	vi.restoreAllMocks();
});

function text() {
	return document.querySelector("#app")!.textContent;
}

async function go(path: string, type?: "reload" | "form" | "goto") {
	const url = new URL(path, document.location.origin);
	const result = await navigate(url, false, type);
	window.history.replaceState(null, "", url);
	return result;
}

test("a page's search params are validated into $page.search and its load", async () => {
	setup();
	await go("/posts?page=2");
	expect($page.search).toEqual({ page: 2 });
	expect(loads).toEqual([{ page: 2 }]);

	await go("/posts");
	expect($page.search).toEqual({ page: 1 });
});

test("a page without a schema gets the raw search params", async () => {
	setup();
	await go("/other?a=1&b=2&b=3");
	expect({ ...$page.search }).toEqual({ a: "1", b: ["2", "3"] });
});

test("invalid search params render the error page with a 400", async () => {
	setup();
	expect(await go("/posts?page=x")).toEqual({ type: "rendered" });
	expect(text()).toBe("error");
	expect($page.status).toBe(400);
	expect($page.error?.message).toBe("Invalid search params: page");
	expect(loads).toEqual([]);
});

test("searchString builds a query string", () => {
	expect(searchString({})).toBe("");
	expect(searchString({ a: 1, b: ["x", "y"], c: undefined, d: null, e: "", f: true })).toBe(
		"?a=1&b=x&b=y&f=true",
	);
});

test("setSearch merges into the current search params and adds a history entry", async () => {
	setup();
	await go("/posts?page=2");
	const length = window.history.length;

	expect(await setSearch({ page: 3 })).toBe(true);
	expect(document.location.search).toBe("?page=3");
	expect($page.search).toEqual({ page: 3 });
	expect(window.history.length).toBe(length + 1);

	expect(await setSearch((current) => ({ page: current.page + 1 }), { replace: true })).toBe(true);
	expect(document.location.search).toBe("?page=4");
	expect(window.history.length).toBe(length + 1);
});

test("load renders a page and adds a history entry, or replaces the current one", async () => {
	setup();
	await go("/posts");
	const length = window.history.length;

	expect(await load("/other")).toBe(true);
	expect(text()).toBe("other");
	expect(document.location.pathname).toBe("/other");
	expect(window.history.length).toBe(length + 1);

	expect(await load("/posts?page=2", { replace: true })).toBe(true);
	expect(text()).toBe("posts 2");
	expect(document.location.pathname + document.location.search).toBe("/posts?page=2");
	expect(window.history.length).toBe(length + 1);
});

test("a cancelled load leaves the history alone", async () => {
	setup();
	await go("/posts");
	const length = window.history.length;
	const remove = beforeNavigate((navigation) => navigation.cancel());

	expect(await load("/other")).toBe(false);
	expect(document.location.pathname).toBe("/posts");
	expect(window.history.length).toBe(length);
	remove();
});

test("without a staleTime, every visit loads", async () => {
	setup(0);
	await go("/posts");
	await go("/other");
	await go("/posts");
	expect(loads).toHaveLength(2);
	expect(client.loadCache.size).toBe(0);
});

test("with a staleTime, a repeat visit reuses the loaded data", async () => {
	setup(60_000);
	await go("/posts");
	expect(text()).toBe("posts 1");
	await go("/other");
	await go("/posts");
	expect(text()).toBe("posts 1");
	expect(loads).toHaveLength(1);

	// Different search params are a different entry
	await go("/posts?page=2");
	expect(loads).toHaveLength(2);
});

test("cached data goes stale after its staleTime", async () => {
	setup(1000);
	const now = vi.spyOn(Date, "now").mockReturnValue(10_000);
	await go("/posts");
	await go("/other");
	now.mockReturnValue(10_999);
	await go("/posts");
	expect(loads).toHaveLength(1);
	now.mockReturnValue(11_000);
	await go("/other");
	await go("/posts");
	expect(loads).toHaveLength(2);
	expect(text()).toBe("posts 2");
});

test("reloads and form renders bypass the cache", async () => {
	setup(60_000);
	await go("/posts");
	await go("/posts", "reload");
	expect(loads).toHaveLength(2);
	await go("/posts", "form");
	expect(loads).toHaveLength(3);
	// ...and refresh it
	await go("/other");
	await go("/posts");
	expect(loads).toHaveLength(3);
	expect(text()).toBe("posts 3");
});

test("a prefetch fills the cache", async () => {
	setup(60_000);
	await go("/other");
	const handler = client.router.match("/posts", new URLSearchParams())!.handler;
	const endPoint = (await handler.endPoint()).default;
	const { default: loadData } = await import("../src/nav/loadData");
	await loadData(handler, {}, "/posts", new URLSearchParams(), [], endPoint, true);
	expect(loads).toHaveLength(1);

	await go("/posts");
	expect(loads).toHaveLength(1);
	expect(text()).toBe("posts 1");
});

test("invalidate clears matching pages and reloads the current one", async () => {
	setup(60_000);
	await go("/posts?page=2");
	await go("/posts");
	expect(loads).toHaveLength(2);

	// Not the current page: cleared, but nothing reloads
	expect(await invalidate("/posts?page=2")).toBe(false);
	expect(loads).toHaveLength(2);
	await go("/posts?page=2");
	expect(loads).toHaveLength(3);

	// The current page reloads
	expect(await invalidate("/posts")).toBe(true);
	expect(loads).toHaveLength(4);
	expect(text()).toBe("posts 4");

	// Everything
	await go("/other");
	expect(await invalidate()).toBe(true);
	expect(client.loadCache.size).toBe(0);
});
