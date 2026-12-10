import { afterEach, expect, test } from "vite-plus/test";
import {
	basicAuth,
	bodyLimit,
	compress,
	cors,
	csrf,
	jwt,
	rateLimit,
	requestId,
	secureHeaders,
	serverTiming,
	signJwt,
	verifyJwt,
} from "../src/middleware";
import ok from "../src/response/ok";
import ServerEvent from "../src/server/ServerEvent";
import type MiddlewareFunction from "../src/server/types/MiddlewareFunction";
import { memoryKv, setDefaultDrivers, setDrivers } from "../src/services";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import { SERVER_ROUTE } from "../src/types/RouteType";

afterEach(() => {
	setDrivers({});
	setDefaultDrivers({});
});

/** Runs a request through a site with one endpoint, at /api. */
function request(
	endPoint: object,
	init: RequestInit & { url?: string } = {},
	global: MiddlewareFunction[] = [],
): Promise<Response> {
	const routes: ManifestRoute[] = [
		{
			path: "/api",
			type: SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: endPoint }),
			subFolder: undefined,
		},
	];
	const load = createServerLoad(new Router().addPages(routes), "", global);
	return load(new ServerEvent(new Request(init.url ?? "http://localhost/api", init)));
}

const hello = { get: async () => ok({ hello: "world" }), post: async () => ok({ posted: true }) };

test("cors answers preflights for allowed origins, and marks their responses", async () => {
	const middleware = [
		cors({ origin: ["https://app.example.com"], credentials: true, maxAge: 600 }),
	];
	const preflight = await request(
		hello,
		{
			method: "OPTIONS",
			headers: {
				Origin: "https://app.example.com",
				"Access-Control-Request-Method": "POST",
				"Access-Control-Request-Headers": "content-type",
			},
		},
		middleware,
	);
	expect(preflight.status).toBe(204);
	expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example.com");
	expect(preflight.headers.get("Access-Control-Allow-Credentials")).toBe("true");
	expect(preflight.headers.get("Access-Control-Allow-Headers")).toBe("content-type");
	expect(preflight.headers.get("Access-Control-Max-Age")).toBe("600");

	const allowed = await request(
		hello,
		{ headers: { Origin: "https://app.example.com" } },
		middleware,
	);
	expect(allowed.headers.get("Access-Control-Allow-Origin")).toBe("https://app.example.com");
	expect(allowed.headers.get("Vary")).toContain("Origin");

	const other = await request(hello, { headers: { Origin: "https://evil.example" } }, middleware);
	expect(other.status).toBe(200);
	expect(other.headers.has("Access-Control-Allow-Origin")).toBe(false);

	const otherPreflight = await request(
		hello,
		{
			method: "OPTIONS",
			headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "POST" },
		},
		middleware,
	);
	expect(otherPreflight.headers.has("Access-Control-Allow-Origin")).toBe(false);

	expect(() => cors({ origin: "*", credentials: true })).toThrow("can't allow credentials");
});

test("secureHeaders adds its defaults, keeps the response's own, and HSTS only on https", async () => {
	const own = { get: async () => new Response("x", { headers: { "X-Frame-Options": "DENY" } }) };
	const middleware = [secureHeaders({ referrerPolicy: false, permissionsPolicy: "camera=()" })];
	const http = await request(own, {}, middleware);
	expect(http.headers.get("X-Content-Type-Options")).toBe("nosniff");
	expect(http.headers.get("X-Frame-Options")).toBe("DENY");
	expect(http.headers.get("Permissions-Policy")).toBe("camera=()");
	expect(http.headers.has("Referrer-Policy")).toBe(false);
	expect(http.headers.has("Strict-Transport-Security")).toBe(false);
	const https = await request(own, { url: "https://localhost/api" }, middleware);
	expect(https.headers.get("Strict-Transport-Security")).toContain("max-age=");
});

test("bodyLimit refuses big bodies, with or without a length", async () => {
	const echo = {
		middleware: [bodyLimit({ max: 10 })],
		post: async (event: any) => ok({ text: await event.request.text() }),
	};
	expect((await request(echo, { method: "POST", body: "small" })).status).toBe(200);
	expect((await request(echo, { method: "POST", body: "far too big a body" })).status).toBe(413);

	const stream = (text: string) =>
		new ReadableStream({
			start(controller) {
				controller.enqueue(new TextEncoder().encode(text));
				controller.close();
			},
		});
	const chunked = (text: string) =>
		request(echo, { method: "POST", body: stream(text), duplex: "half" } as RequestInit);
	const small = await chunked("tiny");
	expect(await small.json()).toEqual({ text: "tiny" });
	expect((await chunked("this is too long")).status).toBe(413);

	// A length that isn't a number doesn't get a body past the limit
	const lying = (text: string) =>
		request(echo, { method: "POST", body: text, headers: { "Content-Length": "lots" } });
	expect((await lying("far too big a body")).status).toBe(413);
	expect((await lying("small")).status).toBe(200);
});

test("requestId keeps a sent id, or makes one, and sends it back", async () => {
	const ids = requestId();
	const endPoint = {
		middleware: [ids],
		get: async (event: any) => ok({ id: event.appData.requestId }),
	};
	const sent = await request(endPoint, { headers: { "X-Request-Id": "abc-123" } });
	expect(await sent.json()).toEqual({ id: "abc-123" });
	expect(sent.headers.get("X-Request-Id")).toBe("abc-123");

	const made = await request(endPoint, { headers: { "X-Request-Id": "bad id with spaces" } });
	const { id } = await made.json();
	expect(id).toMatch(/^[0-9a-f-]{36}$/);
	expect(made.headers.get("X-Request-Id")).toBe(id);
});

test("serverTiming sends what was measured", async () => {
	const endPoint = {
		middleware: [serverTiming()],
		get: async (event: any) => {
			await event.appData.timing.measure("db", async () => 1, "Load posts");
			return ok({ done: true });
		},
	};
	const header = (await request(endPoint)).headers.get("Server-Timing");
	expect(header).toMatch(/^db;desc="Load posts";dur=[\d.]+, total;dur=[\d.]+$/);
	const off = { ...endPoint, middleware: [serverTiming({ enabled: false })] };
	expect((await request(off)).headers.has("Server-Timing")).toBe(false);
});

test("compress gzips text for browsers that take it", async () => {
	const big = { get: async () => ok({ text: "x".repeat(5000) }) };
	const middleware = [compress()];
	const zipped = await request(big, { headers: { "Accept-Encoding": "br, gzip" } }, middleware);
	expect(zipped.headers.get("Content-Encoding")).toBe("gzip");
	expect(zipped.headers.get("Vary")).toContain("Accept-Encoding");
	const text = await new Response(zipped.body!.pipeThrough(new DecompressionStream("gzip"))).text();
	expect(JSON.parse(text).text).toHaveLength(5000);

	const plain = await request(big, { headers: { "Accept-Encoding": "gzip;q=0" } }, middleware);
	expect(plain.headers.has("Content-Encoding")).toBe(false);
	const small = await request(
		{
			get: async () =>
				new Response("hi", { headers: { "Content-Type": "text/plain", "Content-Length": "2" } }),
		},
		{ headers: { "Accept-Encoding": "gzip" } },
		middleware,
	);
	expect(small.headers.has("Content-Encoding")).toBe(false);
});

test("rateLimit answers with a 429 past the limit, per key", async () => {
	setDrivers({ kv: memoryKv() });
	const endPoint = {
		middleware: [
			rateLimit({
				limit: 2,
				window: 60,
				key: (ev) => ev.request.headers.get("X-User") ?? undefined,
			}),
		],
		get: async () => ok({ ok: true }),
	};
	const as = (user: string) => request(endPoint, { headers: { "X-User": user } });
	const first = await as("ann");
	expect(first.headers.get("RateLimit-Remaining")).toBe("1");
	expect((await as("ann")).status).toBe(200);
	const limited = await as("ann");
	expect(limited.status).toBe(429);
	expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
	expect((await as("bo")).status).toBe(200);
	// No key, no limit
	expect((await request(endPoint)).status).toBe(200);
});

test("rateLimit lets a request through when its count can't be stored", async () => {
	// (Workers KV refuses a second write to a key within a second)
	const store = memoryKv();
	setDrivers({
		kv: {
			...store,
			set: async () => {
				throw new Error("KV PUT failed: 429 Too Many Requests");
			},
		},
	});
	const endPoint = {
		middleware: [rateLimit({ limit: 2, key: () => "ann" })],
		get: async () => ok({ ok: true }),
	};
	expect((await request(endPoint)).status).toBe(200);
});

test("basicAuth asks for a name and password, and adds the name", async () => {
	const endPoint = {
		middleware: [basicAuth({ users: { team: "s3cret" } })],
		get: async (event: any) => ok({ user: event.appData.username }),
	};
	const none = await request(endPoint);
	expect(none.status).toBe(401);
	expect(none.headers.get("WWW-Authenticate")).toContain('Basic realm="Restricted"');
	const auth = (pair: string) => ({ headers: { Authorization: `Basic ${btoa(pair)}` } });
	expect((await request(endPoint, auth("team:wrong"))).status).toBe(401);
	expect((await request(endPoint, auth("nobody:s3cret"))).status).toBe(401);
	expect(await (await request(endPoint, auth("team:s3cret"))).json()).toEqual({ user: "team" });
});

test("jwt checks signed tokens, and adds their payload", async () => {
	const secret = "shh";
	const auth = jwt<{ sub: string }>({ secret: () => secret, issuer: "torpor" });
	const endPoint = {
		middleware: [auth],
		get: async (event: any) => ok({ sub: event.appData.jwt.sub }),
	};
	const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

	const good = await signJwt({ sub: "ann", iss: "torpor" }, secret, { expiresIn: 60 });
	expect(await (await request(endPoint, bearer(good))).json()).toEqual({ sub: "ann" });

	expect((await request(endPoint)).status).toBe(401);
	const wrongKey = await signJwt({ sub: "ann", iss: "torpor" }, "other");
	expect((await request(endPoint, bearer(wrongKey))).status).toBe(401);
	const expired = await signJwt({ sub: "ann", iss: "torpor" }, secret, { expiresIn: -10 });
	expect(await verifyJwt(expired, secret)).toEqual({ error: "Token expired" });
	const wrongIssuer = await signJwt({ sub: "ann", iss: "else" }, secret);
	expect((await request(endPoint, bearer(wrongIssuer))).status).toBe(401);

	// An unsigned token ("alg": "none") or one with another algorithm is refused
	const [, payload] = good.split(".");
	const none = `${btoa(JSON.stringify({ alg: "none" })).replace(/=+$/, "")}.${payload}.`;
	expect(await verifyJwt(none, secret)).toEqual({ error: "Algorithm not allowed" });
	const hs512 = await signJwt({ sub: "ann" }, secret, { algorithm: "HS512" });
	expect(await verifyJwt(hs512, secret)).toEqual({ error: "Algorithm not allowed" });
	expect(await verifyJwt(hs512, secret, { algorithms: ["HS512"] })).toMatchObject({
		payload: { sub: "ann" },
	});
	expect(await verifyJwt("not.a.token", secret)).toEqual({ error: "Malformed token" });
	// (A header that's JSON, but not an object)
	const nullHeader = `${btoa("null").replace(/=+$/, "")}.${payload}.AAAA`;
	expect(await verifyJwt(nullHeader, secret)).toEqual({ error: "Malformed token" });
	expect((await request(endPoint, bearer(nullHeader))).status).toBe(401);
});

test("jwt fails without a secret, rather than using an empty one", async () => {
	await expect(signJwt({ sub: "ann" }, "")).rejects.toThrow("needs a secret");
	const token = await signJwt({ sub: "ann" }, "shh");
	await expect(verifyJwt(token, "")).rejects.toThrow("needs a secret");
	await expect(verifyJwt(token, undefined as unknown as string)).rejects.toThrow("needs a secret");
});

test("jwt can read a cookie, and builds with other middleware", async () => {
	const secret = "shh";
	const ids = requestId();
	const token = await signJwt({ sub: "bo" }, secret);
	const endPoint = {
		middleware: [jwt({ secret, cookie: "session" }), ids],
		get: async (event: any) => ok({ sub: event.appData.jwt.sub, id: !!event.appData.requestId }),
	};
	const response = await request(endPoint, { headers: { Cookie: `session=${token}` } });
	expect(await response.json()).toEqual({ sub: "bo", id: true });
});

test("csrf refuses cross-site requests that change things", async () => {
	const middleware = [csrf({ origins: ["https://app.example.com"] })];
	const post = (headers: Record<string, string>, method = "POST") =>
		request(hello, { method, headers, body: method === "GET" ? undefined : "x=1" }, middleware);

	expect((await post({ Origin: "http://localhost" })).status).toBe(200);
	expect((await post({ Origin: "https://app.example.com" })).status).toBe(200);
	const evil = await post({ Origin: "https://evil.example" });
	expect(evil.status).toBe(403);
	expect((await post({ Origin: "null" })).status).toBe(403);
	expect((await post({ Origin: "https://evil.example" }, "DELETE")).status).toBe(403);

	// Without an Origin, the browser's Sec-Fetch-Site decides
	expect((await post({ "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
	expect((await post({ "Sec-Fetch-Site": "same-site" })).status).toBe(403);
	expect((await post({ "Sec-Fetch-Site": "same-origin" })).status).toBe(200);
	// Neither: not a browser, so no cookies to borrow
	expect((await post({})).status).toBe(200);

	// Safe methods are never checked
	expect((await post({ Origin: "https://evil.example" }, "GET")).status).toBe(200);
});

test("csrf can trust origins with a function", async () => {
	const middleware = [csrf({ origins: (origin) => origin.endsWith(".example.com") })];
	const post = (origin: string) =>
		request(hello, { method: "POST", headers: { Origin: origin }, body: "x" }, middleware);
	expect((await post("https://a.example.com")).status).toBe(200);
	expect((await post("https://example.org")).status).toBe(403);
});
