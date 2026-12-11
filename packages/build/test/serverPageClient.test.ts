// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { t_add_element } from "@torpor/view";
import navigate from "../src/nav/navigate";
import $page from "../src/state/$page";
import client from "../src/state/client";
import Router from "../src/site/Router";
import type ManifestRoute from "../src/types/ManifestRoute";
import { LAYOUT_ROUTE, PAGE_ROUTE } from "../src/types/RouteType";

type SlotRender = (
	props: Record<PropertyKey, any> | undefined,
	context: Record<PropertyKey, any> | undefined,
	parent: ParentNode,
	anchor: Node | null,
) => void;

/** A layout that renders its slot in a <main> */
const layoutComponent = (
	_props: any,
	$context: Record<PropertyKey, any> | undefined,
	$slots: Record<string, SlotRender> | undefined,
	parent: ParentNode,
	anchor: Node | null,
): void => {
	const main = parent.ownerDocument!.createElement("main");
	parent.insertBefore(main, anchor);
	$slots!["_"](undefined, $context, main, null);
};

/** A client page */
const pageComponent = (
	_props: any,
	_context: unknown,
	_slots: unknown,
	parent: ParentNode,
	anchor: Node | null,
): void => {
	const p = parent.ownerDocument!.createElement("p");
	p.textContent = "client page";
	t_add_element(p, parent, anchor);
};

const islandModule = pathToFileURL(
	path.join(import.meta.dirname, "fixtures/serverPage/island.js"),
).href;

const routes: ManifestRoute[] = [
	{
		path: "/_layout",
		type: LAYOUT_ROUTE,
		endPoint: () => Promise.resolve({ default: { component: layoutComponent } }),
		subFolder: undefined,
	},
	{
		path: "/blog",
		type: PAGE_ROUTE,
		endPoint: () => Promise.resolve({ default: { component: pageComponent } }),
		subFolder: undefined,
	},
	{
		path: "/post",
		type: PAGE_ROUTE,
		// As the client manifest has it: no component, just the flag
		endPoint: () => Promise.resolve({ default: { render: "server" } }),
		subFolder: undefined,
		render: "server",
	},
];

const postHtml =
	`<h1>Post</h1><t-island data-module="${islandModule}" data-hydrate="load" ` +
	`data-props='{"start":5}' style="display:contents"><button>5</button></t-island>`;

let requests: string[] = [];

beforeEach(() => {
	client.router = new Router().addPages(routes);
	client.layoutStack = [];
	client.prefetchedData = {};
	client.prefetchedServerData = {};
	client.viewTransitions = false;
	document.head.innerHTML = "";
	document.body.innerHTML = '<div id="app"></div>';
	(globalThis as any).islandMounts = 0;
	requests = [];
	vi.spyOn(window, "scrollTo").mockImplementation(() => {});
	vi.stubGlobal(
		"fetch",
		vi.fn(async (url: URL) => {
			requests.push(url.pathname);
			return Response.json({
				loads: [null, null],
				page: {
					html: postHtml,
					head: "<title>Post title</title><style id='post-style'>h1{}</style>",
					meta: { section: "posts" },
				},
			});
		}),
	);
});

async function settle() {
	await new Promise((resolve) => setTimeout(resolve, 300));
}

function app() {
	return document.querySelector("#app")!;
}

test("navigating to a server page shows its HTML, head and meta", async () => {
	expect(await navigate(new URL("http://localhost/blog"))).toEqual({ type: "rendered" });
	expect(app().textContent).toBe("client page");

	expect(await navigate(new URL("http://localhost/post"))).toEqual({ type: "rendered" });
	expect(requests).toEqual(["/post/~server"]);
	expect(app().querySelector("main > h1")!.textContent).toBe("Post");
	expect(document.title).toBe("Post title");
	expect(document.querySelectorAll("#post-style").length).toBe(1);
	expect($page.meta).toEqual({ section: "posts" });

	// Its island hydrates, with the root context
	await settle();
	expect((globalThis as any).islandMounts).toBe(1);
	const button = app().querySelector("button")!;
	expect(button.textContent).toBe("5 at /post");
	button.click();
	expect(button.textContent).toBe("6 at /post");

	// Back to a client page, and to the server page again (its style isn't
	// added twice)
	expect(await navigate(new URL("http://localhost/blog"))).toEqual({ type: "rendered" });
	expect(app().textContent).toBe("client page");
	expect(await navigate(new URL("http://localhost/post"))).toEqual({ type: "rendered" });
	expect(document.querySelectorAll("#post-style").length).toBe(1);
	await settle();
	expect(app().querySelector("button")!.textContent).toBe("5 at /post");
});

test("hydrating a server page keeps its HTML and hydrates its islands", async () => {
	// Without a layout (the hand-written one above can't hydrate)
	client.router = new Router().addPages(routes.slice(1));
	document.body.innerHTML =
		`<div id="app"><![><!^0>${postHtml}<!]><!>` +
		`<script type="application/json" id="t-server-data">{"loads":[null],"page":{"meta":{"section":"posts"}}}</script></div>`;
	const heading = document.querySelector("h1");

	expect(await navigate(new URL("http://localhost/post"), true)).toEqual({ type: "rendered" });
	// No request: the data was embedded
	expect(requests).toEqual([]);
	expect(document.querySelector("h1")).toBe(heading);
	expect($page.meta).toEqual({ section: "posts" });
	await settle();
	const button = app().querySelector("button")!;
	expect(button.textContent).toBe("5 at /post");
	button.click();
	expect(button.textContent).toBe("6 at /post");

	// Leaving it removes it
	expect(await navigate(new URL("http://localhost/blog"))).toEqual({ type: "rendered" });
	expect(app().querySelector("h1")).toBeNull();
	expect(app().textContent).toBe("client page");
});
