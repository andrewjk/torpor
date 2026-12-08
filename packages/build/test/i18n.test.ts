import { expect, test } from "vite-plus/test";
import { DATA_REQUEST_HEADER } from "../src/dataRequest";
import ok from "../src/response/ok";
import seeOther from "../src/response/seeOther";
import ServerEvent from "../src/server/ServerEvent";
import { rewriteBaseInHtml } from "../src/site/basePath";
import {
	type LocaleSettings,
	localizePath,
	localeUrl,
	normalizeI18n,
	preferredLocale,
	splitLocale,
	textDirection,
} from "../src/site/locale";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import { PAGE_ROUTE, PAGE_SERVER_ROUTE, SERVER_ROUTE } from "../src/types/RouteType";

const i18n = normalizeI18n({ locales: ["en", "fr", "ar"], defaultLocale: "en" })!;
const prefixed = normalizeI18n({
	locales: ["en", "fr"],
	defaultLocale: "en",
	prefixDefaultLocale: true,
})!;
const detecting = normalizeI18n({ locales: ["en", "fr"], defaultLocale: "en", detect: true })!;

// Helpers

test("normalizeI18n validates the config", () => {
	expect(i18n).toEqual({
		locales: ["en", "fr", "ar"],
		defaultLocale: "en",
		prefixDefaultLocale: false,
		detect: false,
	});
	expect(normalizeI18n(undefined)).toBeUndefined();
	expect(() => normalizeI18n({ locales: [], defaultLocale: "en" })).toThrow(/at least one/);
	expect(() => normalizeI18n({ locales: ["en"], defaultLocale: "fr" })).toThrow(/defaultLocale/);
	expect(() => normalizeI18n({ locales: ["en", "EN"], defaultLocale: "en" })).toThrow(
		/more than once/,
	);
	expect(() => normalizeI18n({ locales: ["en/x"], defaultLocale: "en/x" })).toThrow(/locale codes/);
});

test("splitLocale takes a locale off the front of a path", () => {
	expect(splitLocale("/fr/about", i18n)).toEqual({ locale: "fr", pathname: "/about" });
	expect(splitLocale("/fr", i18n)).toEqual({ locale: "fr", pathname: "/" });
	expect(splitLocale("/about", i18n)).toEqual({ locale: undefined, pathname: "/about" });
	expect(splitLocale("/french/x", i18n)).toEqual({ locale: undefined, pathname: "/french/x" });
});

test("localizePath puts the locale in, and keeps a locale that's there", () => {
	expect(localizePath("/about", "fr", i18n)).toBe("/fr/about");
	expect(localizePath("/", "fr", i18n)).toBe("/fr");
	expect(localizePath("/about?x=1#top", "fr", i18n)).toBe("/fr/about?x=1#top");
	expect(localizePath("/about", "en", i18n)).toBe("/about");
	// Links to another locale are kept, in their canonical form
	expect(localizePath("/ar/about", "fr", i18n)).toBe("/ar/about");
	expect(localizePath("/en/about", "fr", i18n)).toBe("/about");
	expect(localizePath("/en", "fr", i18n)).toBe("/");
	// Not paths on this site
	expect(localizePath("about", "fr", i18n)).toBe("about");
	expect(localizePath("//cdn.example.com/x", "fr", i18n)).toBe("//cdn.example.com/x");
	expect(localizePath("https://example.com/x", "fr", i18n)).toBe("https://example.com/x");
	// Not pages
	expect(localizePath("/api/x", "fr", i18n, (p) => !p.startsWith("/api"))).toBe("/api/x");
	// When detecting, a link to the default locale keeps its prefix, so the
	// server can remember the choice
	expect(localizePath("/en/about", "fr", detecting)).toBe("/en/about");
	expect(localizePath("/en", "fr", detecting)).toBe("/en");
	// Every locale prefixed
	expect(localizePath("/about", "en", prefixed)).toBe("/en/about");
	expect(localizePath("/en/about", "fr", prefixed)).toBe("/en/about");
});

test("localeUrl links to a page in a locale", () => {
	expect(localeUrl("/about", "fr")).toBe("/fr/about");
	expect(localeUrl("/", "en")).toBe("/en");
});

test("textDirection", () => {
	expect(textDirection("en")).toBe("ltr");
	expect(textDirection("ar")).toBe("rtl");
	expect(textDirection("he-IL")).toBe("rtl");
});

test("preferredLocale reads the cookie, then Accept-Language", () => {
	expect(preferredLocale(null, undefined, i18n)).toBe("en");
	expect(preferredLocale("de, fr;q=0.8, en;q=0.5", undefined, i18n)).toBe("fr");
	expect(preferredLocale("fr-CA, en;q=0.5", undefined, i18n)).toBe("fr");
	expect(preferredLocale("en;q=0.2, ar;q=0.9", undefined, i18n)).toBe("ar");
	expect(preferredLocale("fr", "ar", i18n)).toBe("ar");
	expect(preferredLocale("de", undefined, i18n)).toBe("en");
	// A cookie for a locale the site doesn't have is ignored
	expect(preferredLocale("fr", "de", i18n)).toBe("fr");
});

test("rewriteBaseInHtml localizes page links only", () => {
	const localize = (path: string) =>
		localizePath(path, "fr", i18n, (p) => !p.startsWith("/api") && !p.includes("."));
	const html =
		`<a href="/about">a</a><a href="/app/about">b</a><form action="/posts"></form>` +
		`<a href="/api/x">c</a><a href="/report.pdf">d</a><img src="/logo.png">` +
		`<link rel="icon" href="/favicon.ico"><a href="/en/about">e</a>`;
	expect(rewriteBaseInHtml(html, "/app", localize)).toBe(
		`<a href="/app/fr/about">a</a><a href="/app/fr/about">b</a><form action="/app/fr/posts"></form>` +
			`<a href="/app/api/x">c</a><a href="/app/report.pdf">d</a><img src="/app/logo.png">` +
			`<link rel="icon" href="/app/favicon.ico"><a href="/app/about">e</a>`,
	);
});

// Server

const seen: { url?: string; locale?: string }[] = [];

const component = ($props: { data: any }) => ({
	body: `<a href="/about">about</a><a href="/api">api</a><p>locale=${$props.data?.locale}</p>`,
	head: "",
});

function routes(): ManifestRoute[] {
	return [
		{
			path: "/about",
			type: PAGE_ROUTE,
			endPoint: () => Promise.resolve({ default: { component } }),
			subFolder: undefined,
		},
		{
			path: "/about/~server",
			type: PAGE_SERVER_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: {
						load: async (ev: { url: URL; locale?: string }) => {
							seen.push({ url: ev.url.pathname, locale: ev.locale });
							return ok({ locale: ev.locale });
						},
					},
				}),
			subFolder: undefined,
		},
		{
			path: "/",
			type: PAGE_ROUTE,
			endPoint: () => Promise.resolve({ default: { component } }),
			subFolder: undefined,
		},
		{
			path: "/api",
			type: SERVER_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: {
						get: async (ev: { locale?: string }) => ok({ locale: ev.locale }),
						post: async () => seeOther("/about"),
					},
				}),
			subFolder: undefined,
		},
	];
}

const template = `<html lang="xx"><head>%COMPONENT_HEAD%</head><body><div id="app">%COMPONENT_BODY%</div></body></html>`;

function site(settings: LocaleSettings, base = "") {
	const load = createServerLoad(new Router().addPages(routes()), base, [], false, undefined, {
		i18n: settings,
		origin: "https://example.com",
	});
	return async (path: string, init?: RequestInit) => {
		const ev = new ServerEvent(new Request("http://localhost" + path, init));
		ev.response = await load(ev, template);
		ev.addHeaders();
		return { response: ev.response, ev };
	};
}

test("a page is served in each locale, with the locale in loads", async () => {
	const get = site(i18n);
	seen.length = 0;

	const fr = await get("/fr/about");
	expect(fr.response.status).toBe(200);
	const html = await fr.response.text();
	expect(html).toContain("locale=fr");
	expect(fr.ev.locale).toBe("fr");
	// Loads see the url without the locale
	expect(seen).toEqual([{ url: "/about", locale: "fr" }]);

	const en = await get("/about");
	expect(await en.response.text()).toContain("locale=en");

	// A locale the site doesn't have isn't one
	expect((await get("/de/about")).response.status).toBe(404);
});

test("a page's html has its locale's lang and dir, links, and hreflang alternates", async () => {
	const get = site(i18n);
	const html = await (await get("/ar/about")).response.text();
	expect(html).toContain('<html lang="ar" dir="rtl">');
	// Page links get the locale; endpoints don't
	expect(html).toContain('<a href="/ar/about">');
	expect(html).toContain('<a href="/api">');
	expect(html).toContain('<link rel="alternate" hreflang="en" href="https://example.com/about">');
	expect(html).toContain(
		'<link rel="alternate" hreflang="fr" href="https://example.com/fr/about">',
	);
	expect(html).toContain(
		'<link rel="alternate" hreflang="ar" href="https://example.com/ar/about">',
	);
	expect(html).toContain(
		'<link rel="alternate" hreflang="x-default" href="https://example.com/about">',
	);

	const en = await (await get("/about")).response.text();
	expect(en).toContain('<html lang="en" dir="ltr">');
	expect(en).toContain('<a href="/about">');
});

test("the base path and the locale go together", async () => {
	const get = site(i18n, "/app");
	const res = await get("/app/fr/about");
	const html = await res.response.text();
	expect(html).toContain('<a href="/app/fr/about">');
	expect(html).toContain('hreflang="fr" href="https://example.com/app/fr/about"');
});

test("the default locale's prefix redirects to the url without it", async () => {
	const get = site(i18n);
	const res = await get("/en/about?x=1");
	expect(res.response.status).toBe(308);
	expect(res.response.headers.get("Location")).toBe("/about?x=1");
});

test("redirects stay in the request's locale", async () => {
	const get = site(i18n);
	const res = await get("/fr/api", { method: "POST" });
	expect(res.response.status).toBe(303);
	expect(res.response.headers.get("Location")).toBe("/fr/about");
});

test("endpoints and data requests get the locale too", async () => {
	const get = site(i18n);
	const api = await get("/fr/api");
	expect(await api.response.json()).toEqual({ locale: "fr" });

	const data = await get("/fr/about/~server", { headers: { [DATA_REQUEST_HEADER]: "1" } });
	expect(data.response.status).toBe(200);
	expect(await data.response.json()).toEqual({ loads: [{ locale: "fr" }] });
});

test("with every locale prefixed, a page without one redirects to the default", async () => {
	const get = site(prefixed);
	const res = await get("/about");
	expect(res.response.status).toBe(307);
	expect(res.response.headers.get("Location")).toBe("/en/about");
	expect((await get("/en/about")).response.status).toBe(200);
	// Endpoints aren't redirected
	expect((await get("/api")).response.status).toBe(200);
});

test("detecting: the root redirects to the visitor's language", async () => {
	const get = site(detecting);
	const res = await get("/", { headers: { "Accept-Language": "fr-FR, en;q=0.5" } });
	expect(res.response.status).toBe(307);
	expect(res.response.headers.get("Location")).toBe("/fr");
	expect(res.response.headers.get("Vary")).toContain("Accept-Language");

	// Only the root
	const about = await get("/about", { headers: { "Accept-Language": "fr" } });
	expect(about.response.status).toBe(200);

	// The default locale stays
	expect((await get("/", { headers: { "Accept-Language": "en" } })).response.status).toBe(200);
});

test("detecting: the visitor's choice is remembered in a cookie", async () => {
	const get = site(detecting);
	const fr = await get("/fr/about");
	expect(fr.response.headers.get("set-cookie")).toContain("torpor-locale=fr");

	// Choosing the default locale (a link to `/en`) is remembered too, and
	// wins over the browser's language
	const en = await get("/en", { headers: { "Accept-Language": "fr" } });
	expect(en.response.status).toBe(308);
	expect(en.response.headers.get("set-cookie")).toContain("torpor-locale=en");
	const root = await get("/", {
		headers: { "Accept-Language": "fr", Cookie: "torpor-locale=en" },
	});
	expect(root.response.status).toBe(200);

	// No cookie when it hasn't changed
	const again = await get("/fr/about", { headers: { Cookie: "torpor-locale=fr" } });
	expect(again.response.headers.get("set-cookie")).toBeNull();
});
