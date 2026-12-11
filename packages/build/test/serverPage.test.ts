import { expect, test } from "vite-plus/test";
import { DATA_REUSE_HEADER, DATA_REQUEST_HEADER } from "../src/dataRequest";
import ServerEvent from "../src/server/ServerEvent";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import type ModulePreloads from "../src/types/ModulePreloads";
import type PageServerEndPoint from "../src/types/PageServerEndPoint";
import {
	LAYOUT_ROUTE,
	LAYOUT_SERVER_ROUTE,
	PAGE_ROUTE,
	PAGE_SERVER_ROUTE,
} from "../src/types/RouteType";

const ISLANDS = Symbol.for("torp.islands");

// The layout shows its data and the page in its slot
const layout = async ($props: any, $context: any, $slots: any) => {
	const slot = await $slots._(undefined, $context);
	return {
		body: `<nav>${JSON.stringify($props.data)}</nav><main>${slot}</main>`,
		head: "",
	};
};

// The page shows its data, whether its lazy components would be islands, and
// an island (as the server's `lazy` renders one)
const page = async ($props: any, $context: any) => ({
	body:
		`<h1>${$props.data.title}</h1><p>islands: ${$context?.[ISLANDS] === true}</p>` +
		`<t-island data-module="src/Counter.torp" data-hydrate="load" data-props="{}" style="display:contents"><button>0</button></t-island>`,
	head: "<style id='abc'>h1{}</style>",
});

const layoutServer = {
	load: async () => Response.json({ user: "alice" }),
} satisfies PageServerEndPoint;

const pageServer = {
	load: async () => Response.json({ title: "Hello", secret: "page only" }),
} satisfies PageServerEndPoint;

function routes(): ManifestRoute[] {
	return [
		{
			path: "/_layout",
			type: LAYOUT_ROUTE,
			endPoint: () => Promise.resolve({ default: { component: layout } }),
			subFolder: undefined,
		},
		{
			path: "/_layout/~server",
			type: LAYOUT_SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: layoutServer }),
			subFolder: undefined,
		},
		{
			path: "/post",
			type: PAGE_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: { component: page, render: "server", meta: { section: "posts" } },
				}),
			subFolder: undefined,
			render: "server",
		},
		{
			path: "/post/~server",
			type: PAGE_SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: pageServer }),
			subFolder: undefined,
		},
	];
}

function embedded(html: string) {
	const json = html.match(
		/<script type="application\/json" id="t-server-data">(.*?)<\/script>/,
	)?.[1];
	return json ? JSON.parse(json) : undefined;
}

test("a server page renders in markers, and its data isn't sent", async () => {
	const load = createServerLoad(new Router().addPages(routes()));
	const res = await load(new ServerEvent(new Request("http://localhost/post")), "%COMPONENT_BODY%");
	const html = await res.text();

	// The page is rendered with its data, in the markers its slot adopts
	expect(html).toContain(
		`<main><![><!^0><h1>Hello</h1><p>islands: true</p><t-island data-module="/src/Counter.torp"`,
	);
	expect(html).toContain(`<button>0</button></t-island><!]><!></main>`);
	// The layout gets its own data only, as it does in the browser
	expect(html).toContain(`<nav>{"user":"alice"}</nav>`);
	// The page's data isn't sent, but its meta is
	expect(html).not.toContain("page only");
	expect(embedded(html)).toEqual({
		loads: [{ user: "alice" }, null],
		page: { meta: { section: "posts" } },
	});
});

test("a server page's data request returns its HTML", async () => {
	const load = createServerLoad(new Router().addPages(routes()));
	const res = await load(
		new ServerEvent(
			new Request("http://localhost/post/~server", { headers: { [DATA_REQUEST_HEADER]: "1" } }),
		),
		"%COMPONENT_BODY%",
	);
	const body = await res.json();
	expect(body.loads).toEqual([{ user: "alice" }, null]);
	expect(body.page.html).toBe(
		`<h1>Hello</h1><p>islands: true</p><t-island data-module="/src/Counter.torp" data-hydrate="load" data-props="{}" style="display:contents"><button>0</button></t-island>`,
	);
	expect(body.page.head).toContain("<style id='abc'>h1{}</style>");
	expect(body.page.meta).toEqual({ section: "posts" });
	expect(JSON.stringify(body)).not.toContain("page only");
});

test("a reused layout's data isn't sent again, but the page still gets it", async () => {
	const userPage = async ($props: any) => ({ body: `<p>${$props.data.user}</p>`, head: "" });
	const pageRoutes = routes();
	pageRoutes[2].endPoint = () =>
		Promise.resolve({ default: { component: userPage, render: "server" } });
	const load = createServerLoad(new Router().addPages(pageRoutes));
	const res = await load(
		new ServerEvent(
			new Request("http://localhost/post/~server", {
				headers: { [DATA_REQUEST_HEADER]: "1", [DATA_REUSE_HEADER]: JSON.stringify(["/_layout"]) },
			}),
		),
		"%COMPONENT_BODY%",
	);
	const body = await res.json();
	expect(body.loads).toEqual([null, null]);
	expect(body.page.html).toBe("<p>alice</p>");
});

test("islands point at their chunks in a build", async () => {
	const preloads: ModulePreloads = {
		entry: [],
		routes: {},
		lazy: { "src/Counter.torp": ["/assets/Counter-abc.js", "/assets/shared.js"] },
		styles: { entry: [], routes: {}, lazy: {}, hashes: {} },
	};
	const load = createServerLoad(new Router().addPages(routes()), "/base", [], false, preloads);
	const res = await load(
		new ServerEvent(new Request("http://localhost/base/post")),
		"%COMPONENT_BODY%",
	);
	const html = await res.text();
	expect(html).toContain(`<t-island data-module="/base/assets/Counter-abc.js"`);
});

test("a normal page is unchanged", async () => {
	const pageRoutes = routes();
	pageRoutes[2].endPoint = () => Promise.resolve({ default: { component: page } });
	delete pageRoutes[2].render;
	const load = createServerLoad(new Router().addPages(pageRoutes));
	const res = await load(new ServerEvent(new Request("http://localhost/post")), "%COMPONENT_BODY%");
	const html = await res.text();
	expect(html).toContain(`<main><h1>Hello</h1><p>islands: false</p>`);
	expect(html).toContain(`<nav>{"user":"alice","title":"Hello","secret":"page only"}</nav>`);
	expect(embedded(html).loads[1]).toEqual({ title: "Hello", secret: "page only" });
});

test("a server page's @await values are left out, except in its islands", async () => {
	const awaitPage = async () => ({
		body:
			`<pre>code</pre><!--t-await:["<pre>code</pre>"]-->` +
			`<t-island data-module="src/A.torp" data-hydrate="load" data-props="{}" style="display:contents"><p>a</p><!--t-await:[1]--></t-island>`,
		head: "",
	});
	const pageRoutes = routes();
	pageRoutes[2].endPoint = () =>
		Promise.resolve({ default: { component: awaitPage, render: "server" } });
	const load = createServerLoad(new Router().addPages(pageRoutes));

	const res = await load(new ServerEvent(new Request("http://localhost/post")), "%COMPONENT_BODY%");
	const html = await res.text();
	expect(html).toContain(`<main><![><!^0><pre>code</pre><t-island`);
	expect(html).toContain(`<p>a</p><!--t-await:[1]--></t-island>`);

	const data = await load(
		new ServerEvent(
			new Request("http://localhost/post/~server", { headers: { [DATA_REQUEST_HEADER]: "1" } }),
		),
		"%COMPONENT_BODY%",
	);
	const body = await data.json();
	expect(body.page.html).not.toContain(`["<pre>`);
	expect(body.page.html).toContain(`<!--t-await:[1]-->`);
});
