import { expect, test } from "vite-plus/test";
import ok from "../src/response/ok";
import prerenderCsp from "../src/run/cspHashes";
import ServerEvent from "../src/server/ServerEvent";
import { addNonce, cspPolicy, DEFAULT_DIRECTIVES, hashNonces, normalizeCsp } from "../src/site/csp";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import { PAGE_ROUTE, PAGE_SERVER_ROUTE } from "../src/types/RouteType";

// Helpers

test("normalizeCsp fills in the default policy and checks directives", () => {
	expect(normalizeCsp(undefined)).toBeUndefined();
	expect(normalizeCsp({})).toEqual({
		directives: DEFAULT_DIRECTIVES,
		reportOnly: false,
		mode: "nonce",
	});
	expect(() => normalizeCsp({ mode: "both" as never })).toThrow(/mode/);
	expect(() => normalizeCsp({ directives: { "Script Src": ["'self'"] } })).toThrow(
		/directive name/,
	);
	expect(() => normalizeCsp({ directives: { "script-src": ["'self'; img-src *"] } })).toThrow(
		/list of sources/,
	);
});

test("cspPolicy adds sources to script-src and style-src", () => {
	const sources = { script: ["'nonce-a'"], style: ["'nonce-a'"] };
	expect(cspPolicy({ "script-src": ["'self'"], "img-src": ["*"] }, sources)).toBe(
		"script-src 'self' 'nonce-a'; img-src *",
	);
	// Made from default-src when missing, since they'd fall back to it
	expect(cspPolicy({ "default-src": ["'self'"] }, sources)).toBe(
		"default-src 'self'; script-src 'self' 'nonce-a'; style-src 'self' 'nonce-a'",
	);
	// A nonce would switch 'unsafe-inline' off
	expect(cspPolicy({ "style-src": ["'self'", "'unsafe-inline'"] }, sources)).toBe(
		"style-src 'self' 'unsafe-inline'",
	);
	// Valueless directives, and header-only ones left out of a meta policy
	expect(
		cspPolicy({ "upgrade-insecure-requests": [], "frame-ancestors": ["'none'"] }, sources, true),
	).toBe("upgrade-insecure-requests");
});

test("addNonce marks scripts, styles and asset links", () => {
	expect(
		addNonce(
			`<script src="/a.js"></script><style>p{}</style><link rel="stylesheet" href="/a.css">` +
				`<link rel="modulepreload" href="/b.js" /><link rel="icon" href="/i.svg">` +
				`<script nonce="x"></script>`,
			"N",
		),
	).toBe(
		`<script src="/a.js" nonce="N"></script><style nonce="N">p{}</style>` +
			`<link rel="stylesheet" href="/a.css" nonce="N">` +
			`<link rel="modulepreload" href="/b.js" nonce="N" /><link rel="icon" href="/i.svg">` +
			`<script nonce="x"></script>`,
	);
});

test("hashNonces swaps the nonce for hashes of the trusted inline code", async () => {
	const html =
		`<html><head><style nonce="N">p{}</style></head><body>` +
		`<script nonce="N">go()</script><script>injected()</script>` +
		`<script type="application/json" id="d" nonce="N">{}</script>` +
		`<script type="module" src="/c.js" nonce="N"></script></body></html>`;
	const { html: hashed, hashes } = await hashNonces(html, "N");
	expect(hashed).not.toContain("nonce");
	// sha256 of "go()" and "p{}", from `echo -n go() | openssl sha256 -binary | base64`
	expect(hashes.script).toEqual(["'sha256-5KYv+PUboo5h+0+YAtGRPbwv5d/QxzHslP4YGnUaxRw='"]);
	expect(hashes.style).toHaveLength(1);
});

test("a prerendered page gets its policy in a meta tag, with hashes for a nonce", async () => {
	const csp = normalizeCsp({
		directives: { "script-src": ["'self'"], "frame-ancestors": ["'none'"] },
	})!;
	const html = `<html><head></head><body><script nonce="N">go()</script></body></html>`;
	const response = new Response(null, {
		headers: { "Content-Security-Policy": "script-src 'self' 'nonce-N'; frame-ancestors 'none'" },
	});
	const result = await prerenderCsp(html, response, csp);
	expect(result).toBe(
		`<html><head><meta http-equiv="Content-Security-Policy" content="script-src 'self' ` +
			`'sha256-5KYv+PUboo5h+0+YAtGRPbwv5d/QxzHslP4YGnUaxRw='"></head><body><script>go()</script></body></html>`,
	);
	// A report-only policy can't be a meta tag
	const reportOnly = new Response(null, {
		headers: { "Content-Security-Policy-Report-Only": "script-src 'self' 'nonce-N'" },
	});
	expect(await prerenderCsp(html, reportOnly, { ...csp, reportOnly: true })).not.toContain("<meta");
});

// Server

const template =
	`<html><head><script>analytics()</script>%COMPONENT_HEAD%</head>` +
	`<body><div id="app">%COMPONENT_BODY%</div>` +
	`<script type="module" src="/client.js"></script></body></html>`;

function site(
	options: { reportOnly?: boolean; dev?: boolean; later?: Promise<string>; mode?: "hash" } = {},
) {
	const component = ($props: { data: Record<string, any> }) => ({
		// Page content with a script in it (e.g. from `@html`) mustn't get the nonce
		body: `<p>${$props.data?.now ?? ""}</p><script>injected()</script>`,
		head: `<style id='abc123'>p.abc123{color:red}</style>`,
	});
	const routes: ManifestRoute[] = [
		{
			path: "/",
			type: PAGE_ROUTE,
			endPoint: () => Promise.resolve({ default: { component } }),
			subFolder: undefined,
		},
	];
	if (options.later) {
		routes.push({
			path: "/~server",
			type: PAGE_SERVER_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: { load: async () => ok({ now: "now", later: options.later }) },
				}),
			subFolder: undefined,
		});
	}
	const csp = normalizeCsp({ reportOnly: options.reportOnly, mode: options.mode });
	return createServerLoad(new Router().addPages(routes), "", [], options.dev ?? false, undefined, {
		csp,
	});
}

async function get(load: ReturnType<typeof site>) {
	const response = await load(new ServerEvent(new Request("http://localhost/")), template);
	return { response, html: await response.text() };
}

test("a page gets a nonce in its policy and on Torpor's tags, not its content", async () => {
	const { response, html } = await get(site());
	const policy = response.headers.get("Content-Security-Policy")!;
	const nonce = /'nonce-([^']+)'/.exec(policy)![1];
	expect(policy).toContain(`script-src 'self' 'nonce-${nonce}'`);
	expect(policy).toContain(`style-src 'self' 'nonce-${nonce}'`);
	expect(policy).toContain("object-src 'none'");

	expect(html).toContain(`<script nonce="${nonce}">analytics()</script>`);
	expect(html).toContain(`<script type="module" src="/client.js" nonce="${nonce}">`);
	expect(html).toContain(`<style id='abc123' nonce="${nonce}">`);
	expect(html).toContain("<script>injected()</script>");
});

test("components get the nonce as $page.nonce, for their own scripts", async () => {
	const component = (_props: unknown, context: { $page: { nonce?: string } }) => ({
		body: `<script nonce="${context.$page.nonce}">mine()</script>`,
		head: "",
	});
	const routes: ManifestRoute[] = [
		{
			path: "/",
			type: PAGE_ROUTE,
			endPoint: () => Promise.resolve({ default: { component } }),
			subFolder: undefined,
		},
	];
	const load = createServerLoad(new Router().addPages(routes), "", [], false, undefined, {
		csp: normalizeCsp({}),
	});
	const { response, html } = await get(load);
	const nonce = /'nonce-([^']+)'/.exec(response.headers.get("Content-Security-Policy")!)![1];
	expect(html).toContain(`<script nonce="${nonce}">mine()</script>`);
});

test("each response has its own nonce", async () => {
	const load = site();
	const a = (await get(load)).response.headers.get("Content-Security-Policy");
	const b = (await get(load)).response.headers.get("Content-Security-Policy");
	expect(a).not.toBe(b);
});

test("a report-only policy uses the report-only header", async () => {
	const { response } = await get(site({ reportOnly: true }));
	expect(response.headers.get("Content-Security-Policy")).toBeNull();
	expect(response.headers.get("Content-Security-Policy-Report-Only")).toContain("'nonce-");
});

test("there's no policy in dev", async () => {
	const { response, html } = await get(site({ dev: true }));
	expect(response.headers.get("Content-Security-Policy")).toBeNull();
	expect(html).not.toContain("nonce");
});

test("streamed deferred data scripts get the nonce", async () => {
	const { response, html } = await get(site({ later: Promise.resolve("later") }));
	const nonce = /'nonce-([^']+)'/.exec(response.headers.get("Content-Security-Policy")!)![1];
	expect(html).toContain(`<script nonce="${nonce}">(()=>{const g=globalThis;`);
	expect(html).toContain(`<script nonce="${nonce}">__torporDeferred.resolve("d0","later")`);
});

test("in hash mode, an unchanged page has the same hashed policy and ETag", async () => {
	const load = site({ mode: "hash" });
	const a = await get(load);
	const b = await get(load);
	const policy = a.response.headers.get("Content-Security-Policy")!;
	expect(policy).not.toContain("nonce");
	expect(policy).toMatch(/script-src 'self' 'sha256-[^']+'; style-src 'self' 'sha256-[^']+'/);
	expect(a.html).not.toContain("nonce");
	expect(b.response.headers.get("Content-Security-Policy")).toBe(policy);
	expect(b.response.headers.get("ETag")).toBe(a.response.headers.get("ETag"));
	expect(b.html).toBe(a.html);
	// The page's own script isn't one of Torpor's, so it isn't hashed
	const injected = await hashNonces(`<script nonce="x">injected()</script>`, "x");
	expect(policy).not.toContain(injected.hashes.script[0]);
});

test("in hash mode, a page that streams deferred data keeps the nonce", async () => {
	const { response, html } = await get(site({ mode: "hash", later: Promise.resolve("later") }));
	const nonce = /'nonce-([^']+)'/.exec(response.headers.get("Content-Security-Policy")!)![1];
	expect(html).toContain(`<script nonce="${nonce}">__torporDeferred.resolve("d0","later")`);
});
