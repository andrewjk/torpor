// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { CLIENT_CONTEXT_HEADER, SERVER_CONTEXT_HEADER } from "../src/dataRequest";
import ok from "../src/response/ok";
import ServerEvent from "../src/server/ServerEvent";
import defineMiddleware from "../src/server/defineMiddleware";
import { callFetch, clientMiddleware, useClientMiddleware } from "../src/nav/clientMiddleware";
import navigate from "../src/nav/navigate";
import formSubmit from "../src/nav/formSubmit";
import { command, query } from "../src/nav/serverCalls";
import type { StandardSchemaV1 } from "../src/types/StandardSchema";

vi.mock("../src/nav/navigate", () => ({ default: vi.fn() }));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

const registered: unknown[] = (globalThis as any)[Symbol.for("torp.ClientMiddleware")];

beforeEach(() => {
	vi.mocked(navigate).mockResolvedValue({ type: "rendered" });
	fetchMock.mockImplementation(
		async () =>
			new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } }),
	);
});

afterEach(() => {
	registered.length = 0;
	fetchMock.mockReset();
});

const sentHeaders = (index = 0) => new Headers(fetchMock.mock.calls[index][1]?.headers);
const sentContext = (index = 0) => {
	const header = sentHeaders(index).get(CLIENT_CONTEXT_HEADER);
	return header === null ? undefined : JSON.parse(decodeURIComponent(header));
};

// --- Client ---

test("without middleware or context, a call is sent as it is", async () => {
	const init = { method: "GET", headers: { "X-A": "1" } };
	await callFetch("query", "/api/a", init);
	expect(fetchMock).toHaveBeenCalledWith("/api/a", init);
});

test("registered middleware runs around every kind of call, in order", async () => {
	const log: string[] = [];
	const first = clientMiddleware(async (call, next) => {
		log.push(`first ${call.kind} ${call.method} ${call.url}`);
		call.context.token = "abc";
		const response = await next();
		log.push(`first got ${response.status}`);
		return response;
	});
	const second = clientMiddleware((call, next) => {
		log.push("second");
		call.headers.set("X-Trace", "t1");
		call.context.tenant = "ünï";
		return next();
	});
	useClientMiddleware(first, second);
	// Registering again does nothing
	useClientMiddleware(first);

	await query<any>("/api/posts");
	expect(log).toEqual(["first query GET /api/posts", "second", "first got 200"]);
	expect(sentHeaders().get("X-Trace")).toBe("t1");
	expect(sentContext()).toEqual({ token: "abc", tenant: "ünï" });

	await command<any>("/api/posts").post({ body: { title: "Hi" } });
	expect(log[3]).toBe("first command POST /api/posts");
	// The JSON body's header is kept
	expect(sentHeaders(1).get("Content-Type")).toBe("application/json");

	const form = document.createElement("form");
	form.setAttribute("action", "http://localhost/posts");
	await formSubmit({ preventDefault: () => {}, target: form } as unknown as SubmitEvent);
	expect(log[6]).toBe("first form POST http://localhost/posts");
	expect(sentContext(2)).toEqual({ token: "abc", tenant: "ünï" });
	// The form submit's own headers are kept
	expect(sentHeaders(2).get("X-Torpor-Form-Submit")).toBe("1");
});

test("middleware can replace the response, or retry", async () => {
	let tries = 0;
	fetchMock.mockImplementation(async () =>
		++tries === 1 ? new Response(null, { status: 401 }) : new Response("ok"),
	);
	useClientMiddleware(
		clientMiddleware(async (call, next) => {
			const response = await next();
			if (response.status !== 401) return response;
			call.context.token = "fresh";
			return await next();
		}),
	);

	const response = (await query<any>("/api/raw")) as Response;
	expect(await response.text()).toBe("ok");
	expect(sentContext(1)).toEqual({ token: "fresh" });
});

test("a call can send context of its own, which isn't batched", async () => {
	await Promise.all([
		query<any>("/api/a", { batch: true, context: { token: "a" } }),
		query<any>("/api/b", { batch: true, context: { token: "b" } }),
	]);
	expect(fetchMock.mock.calls.map(([target]) => target)).toEqual(["/api/a", "/api/b"]);
	expect(sentContext(0)).toEqual({ token: "a" });
	expect(sentContext(1)).toEqual({ token: "b" });
});

// --- Server ---

const tokenSchema: StandardSchemaV1<{ token: string }, { token: string }> = {
	"~standard": {
		version: 1,
		vendor: "test",
		validate: (value: any) =>
			typeof value?.token === "string"
				? { value: { token: value.token } }
				: { issues: [{ message: "Token required", path: ["token"] }] },
	},
};

const auth = defineMiddleware({ fromClient: tokenSchema }, (_ev, sent) =>
	sent ? { user: `user-${sent.token}` } : undefined,
);

const request = (context?: string) =>
	new ServerEvent(
		new Request("http://localhost/api/me", {
			headers: context === undefined ? {} : { [CLIENT_CONTEXT_HEADER]: context },
		}),
	);

test("server middleware reads what the client sent", async () => {
	const ev = request(encodeURIComponent(JSON.stringify({ token: "t1", extra: true })));
	expect(await auth.enter!(ev)).toBeUndefined();
	expect(ev.appData).toEqual({ user: "user-t1" });
});

test("nothing sent passes undefined, and invalid values are rejected", async () => {
	const none = request();
	expect(await auth.enter!(none)).toBeUndefined();
	expect(none.appData).toEqual({});

	for (const bad of [
		encodeURIComponent(JSON.stringify({ token: 5 })),
		encodeURIComponent("[1]"),
		"%E0%A4%A",
		"not json",
	]) {
		const ev = request(bad);
		const response = await auth.enter!(ev);
		expect(response?.status).toBe(400);
		expect(ev.appData).toEqual({});
	}
});

test("a call's context reaches the server's middleware", async () => {
	useClientMiddleware(
		clientMiddleware<typeof auth>((call, next) => {
			call.context.token = "t2";
			return next();
		}),
	);
	await query<any>("/api/me");
	const [target, init] = fetchMock.mock.calls[0] as [string, RequestInit];
	const ev = new ServerEvent(new Request(`http://localhost${target}`, init));
	await auth.enter!(ev);
	expect(ev.appData.user).toBe("user-t2");
	void ok;
});

// --- Values back from the server ---

const session = defineMiddleware(
	{ toClient: (ev) => ({ expiresIn: ev.appData.expiresIn as number }) },
	(ev) => {
		ev.appData.expiresIn = 60;
		return { session: "s1" };
	},
);
const tracing = defineMiddleware({ toClient: () => ({ traceId: "t-1" }) }, () => undefined);

test("server middleware sends values back, merged into one header", async () => {
	const ev = new ServerEvent(new Request("http://localhost/api/me"));
	for (const middleware of [session, tracing]) await middleware.enter!(ev);
	for (const middleware of [tracing, session]) await middleware.exit!(ev);
	ev.response = new Response("ok");
	ev.addHeaders();
	const header = ev.response.headers.get(SERVER_CONTEXT_HEADER)!;
	expect(JSON.parse(decodeURIComponent(header))).toEqual({ traceId: "t-1", expiresIn: 60 });
});

test("client middleware reads what the server sent back", async () => {
	let tries = 0;
	fetchMock.mockImplementation(
		async () =>
			new Response("{}", {
				status: ++tries === 1 ? 401 : 200,
				headers: {
					"Content-Type": "application/json",
					...(tries === 1
						? { [SERVER_CONTEXT_HEADER]: encodeURIComponent(JSON.stringify({ traceId: "a" })) }
						: { [SERVER_CONTEXT_HEADER]: encodeURIComponent(JSON.stringify({ expiresIn: 9 })) }),
				},
			}),
	);
	const seen: unknown[] = [];
	useClientMiddleware(
		clientMiddleware<[typeof session, typeof tracing]>(async (call, next) => {
			expect(call.fromServer).toEqual({});
			let response = await next();
			seen.push({ ...call.fromServer });
			if (response.status === 401) {
				response = await next();
				seen.push({ ...call.fromServer });
			}
			return response;
		}),
	);
	await query<any>("/api/me");
	// A retry's values replace the first try's
	expect(seen).toEqual([{ traceId: "a" }, { expiresIn: 9 }]);
});

test("a garbled header from the server is ignored", async () => {
	fetchMock.mockImplementation(
		async () =>
			new Response("{}", {
				headers: { "Content-Type": "application/json", [SERVER_CONTEXT_HEADER]: "%E0%A4%A" },
			}),
	);
	let fromServer: unknown;
	useClientMiddleware(
		clientMiddleware(async (call, next) => {
			const response = await next();
			fromServer = call.fromServer;
			return response;
		}),
	);
	await query<any>("/api/garbled");
	expect(fromServer).toEqual({});
});
