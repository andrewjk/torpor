// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { t_add_element } from "@torpor/view";
import navigate from "../src/nav/navigate";
import $page from "../src/state/$page";
import client from "../src/state/client";
import { normalizeI18n } from "../src/site/locale";
import Router from "../src/site/Router";
import type ManifestRoute from "../src/types/ManifestRoute";
import { ERROR_ROUTE, PAGE_ROUTE, PAGE_SERVER_ROUTE } from "../src/types/RouteType";

function page(name: string) {
	return (props: any, _context: any, _slots: any, parent: ParentNode, anchor: Node | null) => {
		const p = parent.ownerDocument!.createElement("p");
		p.textContent = `${name} ${props.data?.loaded ?? ""}`.trim();
		t_add_element(p, parent, anchor);
	};
}

const routes: ManifestRoute[] = [
	{
		path: "/about",
		type: PAGE_ROUTE,
		endPoint: () => Promise.resolve({ default: { component: page("about") } }),
		subFolder: undefined,
	},
	{
		path: "/about/~server",
		type: PAGE_SERVER_ROUTE,
		endPoint: () => Promise.resolve({ default: { load: async () => {} } }),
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

function setup(locale: string, prefixDefaultLocale = false) {
	client.router = new Router();
	client.router.addPages(routes);
	client.i18n = normalizeI18n({ locales: ["en", "fr"], defaultLocale: "en", prefixDefaultLocale });
	client.locale = locale;
	$page.locale = locale;
}

beforeEach(() => {
	client.layoutStack = [];
	client.prefetchedData = {};
	client.prefetchedServerData = {};
	client.loadCache.clear();
	client.viewTransitions = false;
	document.body.innerHTML = '<div id="app"></div>';
	window.history.replaceState(null, "", "/");
	vi.spyOn(window, "scrollTo").mockImplementation(() => {});
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => Response.json({ loads: [{ loaded: "data" }] })),
	);
});

afterEach(() => {
	client.i18n = undefined;
	client.locale = undefined;
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function go(path: string, type?: "goto" | "link") {
	return navigate(new URL(path, document.location.origin), false, type);
}

function text() {
	return document.querySelector("#app")!.textContent;
}

test("a page in the same locale renders on the client, routed without the locale", async () => {
	setup("fr");
	expect((await go("/fr/other")).type).not.toBe("server-only");
	expect(text()).toBe("other");
	expect($page.url.pathname).toBe("/other");
});

test("a page's data is requested in its locale", async () => {
	setup("fr");
	await go("/fr/about");
	expect(text()).toBe("about data");
	const url = vi.mocked(fetch).mock.calls[0][0] as string;
	expect(new URL(url, document.location.origin).pathname).toBe("/fr/about/~server");
});

test("a page in another locale is loaded from the server", async () => {
	setup("fr");
	expect((await go("/other")).type).toBe("server-only");
	setup("en");
	expect((await go("/fr/other")).type).toBe("server-only");
});

test("the default locale's prefix is left for the server to redirect", async () => {
	setup("en");
	expect((await go("/en/other")).type).toBe("server-only");
	expect((await go("/other")).type).not.toBe("server-only");
});

test("load() without a locale stays in the page's locale", async () => {
	setup("fr");
	expect((await go("/other", "goto")).type).not.toBe("server-only");
	expect(text()).toBe("other");
});

test("with every locale prefixed, a url without one goes to the server", async () => {
	setup("en", true);
	expect((await go("/other")).type).toBe("server-only");
	expect((await go("/en/other")).type).not.toBe("server-only");
	expect(text()).toBe("other");
});
