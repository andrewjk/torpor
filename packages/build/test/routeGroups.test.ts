import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, test } from "vite-plus/test";
import route from "../src/nav/route";
import { expandPath, resolvePrerenderPaths } from "../src/run/runPrerender";
import ServerEvent from "../src/server/ServerEvent";
import Router from "../src/site/Router";
import Site from "../src/site/Site";
import { checkRouteConflicts } from "../src/site/checkRoutes";
import findErrorRoute from "../src/site/findErrorRoute";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import type PageState from "../src/types/PageState";
import type Route from "../src/types/Route";
import { ERROR_ROUTE, LAYOUT_ROUTE, PAGE_ROUTE, SERVER_ROUTE } from "../src/types/RouteType";
import PathTrie from "../src/utils/pathTrie";
import { expandOptional, stripGroups, urlPatterns } from "../src/utils/routeSegments";

describe("route segments", () => {
	test("route groups are stripped", () => {
		expect(stripGroups("/(marketing)/about")).toBe("/about");
		expect(stripGroups("/(marketing)")).toBe("/");
		expect(stripGroups("/(a)/(b)/x/(c)/y")).toBe("/x/y");
		expect(stripGroups("/about")).toBe("/about");
	});

	test("optional params are expanded", () => {
		expect(expandOptional("/[[lang]]/about")).toEqual(["/about", "/[lang]/about"]);
		expect(expandOptional("/[[lang]]")).toEqual(["/", "/[lang]"]);
		expect(expandOptional("/a/[[x]]/[[y]]")).toEqual(["/a", "/a/[y]", "/a/[x]", "/a/[x]/[y]"]);
		expect(urlPatterns("/(shop)/[[lang]]/cart")).toEqual(["/cart", "/[lang]/cart"]);
	});

	test("optional splats are rejected", () => {
		expect(() => expandOptional("/docs/[[...path]]")).toThrow(/Optional splats/);
	});
});

describe("PathTrie", () => {
	test("skips route groups", () => {
		const trie = new PathTrie<string>();
		trie.insert("/(marketing)/about", "about");
		trie.insert("/(app)/dashboard/[id]", "dashboard");
		expect(trie.match("/about")?.value).toBe("about");
		expect(trie.match("/dashboard/5")).toEqual({ value: "dashboard", params: { id: "5" } });
		expect(trie.match("/(marketing)/about")).toBeUndefined();
	});

	test("matches optional params with and without a value", () => {
		const trie = new PathTrie<string>();
		trie.insert("/[[lang]]/about", "about");
		expect(trie.match("/about")).toEqual({ value: "about", params: undefined });
		expect(trie.match("/en/about")).toEqual({ value: "about", params: { lang: "en" } });
		expect(trie.match("/en/fr/about")).toBeUndefined();
	});

	test("params with different names at the same level keep their names", () => {
		const trie = new PathTrie<string>();
		trie.insert("/[[lang]]/about", "about");
		trie.insert("/[slug]", "post");
		expect(trie.match("/hello")).toEqual({ value: "post", params: { slug: "hello" } });
		expect(trie.match("/en/about")).toEqual({ value: "about", params: { lang: "en" } });
	});

	test("an exact route wins over an optional param left out", () => {
		const trie = new PathTrie<string>();
		trie.insert("/about", "plain");
		trie.insert("/[[lang]]/about", "localised");
		expect(trie.match("/about")?.value).toBe("plain");
		expect(trie.match("/de/about")?.value).toBe("localised");
	});
});

describe("Router", () => {
	const noop = async () => {};

	test("a group's layout applies to its routes only", () => {
		const r = new Router();
		r.addPage("/_layout", LAYOUT_ROUTE, noop);
		r.addPage("/(app)/_layout", LAYOUT_ROUTE, noop);
		r.addPage("/(app)/dashboard", PAGE_ROUTE, noop);
		r.addPage("/(marketing)/about", PAGE_ROUTE, noop);

		const dashboard = r.match("/dashboard", new URLSearchParams());
		expect(dashboard?.handler.path).toBe("/(app)/dashboard");
		expect(dashboard?.handler.layouts?.map((l) => l.path)).toEqual(["/_layout", "/(app)/_layout"]);

		const about = r.match("/about", new URLSearchParams());
		expect(about?.handler.path).toBe("/(marketing)/about");
		expect(about?.handler.layouts?.map((l) => l.path)).toEqual(["/_layout"]);
	});

	test("an optional param's folder layout applies with and without it", () => {
		const r = new Router();
		r.addPage("/[[lang]]/_layout", LAYOUT_ROUTE, noop);
		r.addPage("/[[lang]]/about", PAGE_ROUTE, noop);

		const plain = r.match("/about", new URLSearchParams());
		expect(plain?.params).toBeUndefined();
		expect(plain?.handler.layouts?.map((l) => l.path)).toEqual(["/[[lang]]/_layout"]);

		const localised = r.match("/fr/about", new URLSearchParams());
		expect(localised?.params).toEqual({ lang: "fr" });
	});

	test("routes can be found by their path", () => {
		const r = new Router();
		r.addPage("/_error", ERROR_ROUTE, noop);
		r.addPage("/(admin)/_error", ERROR_ROUTE, noop);
		expect(r.matchPath("/(admin)/_error", new URLSearchParams())?.handler.path).toBe(
			"/(admin)/_error",
		);
		expect(r.matchPath("/nope", new URLSearchParams())).toBeUndefined();
	});

	test("the nearest error route ignores groups and optional params", () => {
		const r = new Router();
		r.addPage("/(admin)/_error", ERROR_ROUTE, noop);
		r.addPage("/_error", ERROR_ROUTE, noop);
		r.addPage("/(shop)/shop/_error", ERROR_ROUTE, noop);
		r.addPage("/[[lang]]/docs/_error", ERROR_ROUTE, noop);
		expect(findErrorRoute(r, "/nope")).toBe("/_error");
		expect(findErrorRoute(r, "/shop/nope")).toBe("/(shop)/shop/_error");
		expect(findErrorRoute(r, "/docs/nope")).toBe("/[[lang]]/docs/_error");
	});
});

describe("rendering", () => {
	const layout = (name: string) => async (_: unknown, $context: any, $slots: any) => ({
		body: `<div class="${name}">${await $slots._(undefined, $context)}</div>`,
		head: "",
	});
	const page = (_: unknown, { $page }: { $page: PageState }) => ({
		body: `<p>page ${$page.url.pathname}</p>`,
		head: "",
	});
	const errorPage = (name: string) => () => ({ body: `<p>${name} error</p>`, head: "" });

	const component = (component: unknown) => () => Promise.resolve({ default: { component } });
	const routes: ManifestRoute[] = [
		{ path: "/_layout", type: LAYOUT_ROUTE, endPoint: component(layout("root")) },
		{ path: "/(app)/_layout", type: LAYOUT_ROUTE, endPoint: component(layout("app")) },
		{ path: "/(app)/dashboard", type: PAGE_ROUTE, endPoint: component(page) },
		{ path: "/(app)/_error", type: ERROR_ROUTE, endPoint: component(errorPage("app")) },
		{ path: "/(marketing)/about", type: PAGE_ROUTE, endPoint: component(page) },
		{ path: "/[[lang]]/_layout", type: LAYOUT_ROUTE, endPoint: component(layout("lang")) },
		{ path: "/[[lang]]/help", type: PAGE_ROUTE, endPoint: component(page) },
		{ path: "/_error", type: ERROR_ROUTE, endPoint: component(errorPage("root")) },
	].map((r) => ({ ...r, subFolder: undefined }));
	const template = `<html><head></head><body><div id="app">%COMPONENT_BODY%</div></body></html>`;
	const load = createServerLoad(new Router().addPages(routes));
	const get = async (url: string) => {
		const res = await load(new ServerEvent(new Request(`http://localhost${url}`)), template);
		return { status: res.status, html: await res.text() };
	};

	test("a page in a group renders inside the group's layout", async () => {
		const dashboard = await get("/dashboard");
		expect(dashboard.status).toBe(200);
		expect(dashboard.html).toContain(
			'<div class="root"><div class="app"><p>page /dashboard</p></div></div>',
		);

		const about = await get("/about");
		expect(about.html).toContain('<div class="root"><p>page /about</p></div>');
	});

	test("a page with an optional param renders with and without it", async () => {
		const plain = await get("/help");
		expect(plain.status).toBe(200);
		expect(plain.html).toContain('<div class="lang"><p>page /help</p></div>');

		const localised = await get("/de/help");
		expect(localised.status).toBe(200);
		expect(localised.html).toContain('<div class="lang"><p>page /de/help</p></div>');
	});

	test("an unmatched url gets the error page outside the groups", async () => {
		const res = await get("/nope");
		expect(res.status).toBe(404);
		expect(res.html).toContain("<p>root error</p>");
	});
});

describe("route", () => {
	test("leaves out route groups", () => {
		expect(route("/(shop)/cart")).toBe("/cart");
		expect(route("/(shop)")).toBe("/");
	});

	test("fills in or leaves out optional params", () => {
		expect(route("/[[lang]]/about")).toBe("/about");
		expect(route("/[[lang]]/about", {})).toBe("/about");
		expect(route("/[[lang]]/about", { lang: "en" })).toBe("/en/about");
		expect(route("/[[lang]]")).toBe("/");
		expect(route("/[[lang]]/posts/[id]", { id: "5" })).toBe("/posts/5");
		expect(route("/[[lang]]/posts/[id]", { lang: "fr", id: "5" })).toBe("/fr/posts/5");
	});
});

describe("prerendering", () => {
	test("paths leave out groups and missing optional params", () => {
		expect(expandPath("/(docs)/guide", {})).toBe("/guide");
		expect(expandPath("/[[lang]]/about", {})).toBe("/about");
		expect(expandPath("/[[lang]]/about", { lang: "en" })).toBe("/en/about");
	});

	test("routes with groups and optional params are prerendered", async () => {
		const endPoint = (value: unknown) => () => Promise.resolve({ default: value });
		const paths = await resolvePrerenderPaths(
			[
				{ path: "/(docs)/guide", type: PAGE_ROUTE, endPoint: endPoint({ prerender: true }) },
				{ path: "/[[lang]]/about", type: PAGE_ROUTE, endPoint: endPoint({ prerender: true }) },
				{
					path: "/[[lang]]/contact",
					type: PAGE_ROUTE,
					endPoint: endPoint({ prerender: { params: [{}, { lang: "en" }] } }),
				},
			],
			undefined,
		);
		expect(paths.map((p) => p.path)).toEqual(["/guide", "/about", "/contact", "/en/contact"]);
	});
});

describe("route conflicts", () => {
	const page = (p: string, file = `routes${p}/+page.ts`): Route => ({
		path: p,
		file,
		type: PAGE_ROUTE,
	});

	test("pages served at the same url are reported", () => {
		const issues = checkRouteConflicts([page("/(a)/about"), page("/(b)/about")]);
		expect(issues).toHaveLength(1);
		expect(issues[0].severity).toBe("error");
		expect(issues[0].message).toContain('both served at "/about"');

		expect(checkRouteConflicts([page("/[[lang]]/about"), page("/[x]/about")])).toHaveLength(1);
		expect(checkRouteConflicts([page("/(a)/posts/[id]"), page("/posts/[slug]")])).toHaveLength(1);
	});

	test("pages at different urls, or a page and an endpoint, aren't reported", () => {
		expect(checkRouteConflicts([page("/(a)/about"), page("/(a)/contact")])).toEqual([]);
		expect(
			checkRouteConflicts([
				page("/(a)/about"),
				{ path: "/about", type: SERVER_ROUTE, file: "routes/about/+server.ts" },
			]),
		).toEqual([]);
	});
});

describe("Site", () => {
	test("route folders keep groups and optional params in the route path", async () => {
		const root = await fs.mkdtemp(path.join(tmpdir(), "torpor-groups-"));
		const files = [
			"routes/(marketing)/_layout.ts",
			"routes/(marketing)/about/+page.ts",
			"routes/[[lang]]/help/+page.ts",
		];
		for (const file of files) {
			await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
			await fs.writeFile(path.join(root, file), "export default {};\n");
		}
		const site = new Site();
		site.root = root;
		await site.addRouteFolder("routes");
		expect(site.routes.map((r) => r.path).sort()).toEqual([
			"/(marketing)/_layout",
			"/(marketing)/about",
			"/[[lang]]/help",
		]);
		await fs.rm(root, { recursive: true, force: true });
	});

	test("code routes can use groups and optional params", () => {
		const site = new Site();
		site.addRoute("/(admin)", { layout: "./src/AdminLayout.torp" });
		site.addRoute("/(admin)/users", { page: "./src/Users.torp" });
		site.addRoute("/[[lang]]/about", { page: "./src/About.torp" });
		expect(site.routes.map((r) => r.path).sort()).toEqual([
			"/(admin)/_layout",
			"/(admin)/users",
			"/[[lang]]/about",
		]);
	});
});
