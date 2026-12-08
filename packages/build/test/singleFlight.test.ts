import { beforeEach, expect, test } from "vite-plus/test";
import {
	DATA_REUSE_HEADER,
	QUERIES_HEADER,
	REFRESH_HEADER,
	REFRESHED_HEADER,
} from "../src/dataRequest";
import ok from "../src/response/ok";
import seeOther from "../src/response/seeOther";
import unprocessable from "../src/response/unprocessable";
import ServerEvent from "../src/server/ServerEvent";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import type PageServerEndPoint from "../src/types/PageServerEndPoint";
import type ServerHook from "../src/types/ServerHook";
import {
	HOOK_SERVER_ROUTE,
	LAYOUT_ROUTE,
	LAYOUT_SERVER_ROUTE,
	PAGE_ROUTE,
	PAGE_SERVER_ROUTE,
	SERVER_ROUTE,
} from "../src/types/RouteType";

let count = 0;
const hookCalls: string[] = [];

const rootHook: ServerHook = {
	enter: (ev) => {
		hookCalls.push(ev.url.pathname);
	},
};

const layoutServer = {
	load: async () => Response.json({ layout: true }),
} satisfies PageServerEndPoint;

const pageServer = {
	load: async () => Response.json({ count }),
	actions: {
		add: async () => {
			count++;
			const response = ok({ added: true });
			response.headers.append("Set-Cookie", "last=add");
			return response;
		},
		text: async () => {
			count++;
			return new Response("done");
		},
		fail: async () => unprocessable({ message: "nope" }),
		away: async () => seeOther("/elsewhere"),
		file: async () =>
			new Response("a,b", {
				headers: { "Content-Disposition": 'attachment; filename="data.csv"' },
			}),
	},
} satisfies PageServerEndPoint;

const deferredServer = {
	load: async () => ({ count, later: Promise.resolve("slow") }) as any,
} satisfies PageServerEndPoint;

const todosApi = {
	get: async ({ url }: any) => Response.json({ count, filter: url.searchParams.get("filter") }),
	post: async () => {
		count++;
		return Response.json({ id: count });
	},
	del: async () => {
		count--;
		return new Response(null, { status: 204 });
	},
	put: async () => new Response("done"),
	patch: async () => Response.json({ message: "no" }, { status: 422 }),
};

const guardedApi = {
	get: async () => Response.json({ secret: true }),
	middleware: [{ enter: () => new Response("Forbidden", { status: 403 }) }],
};

const component = () => ({ body: "", head: "" });

function makeLoad() {
	const routes: ManifestRoute[] = [
		{
			path: "/_hook/~server",
			type: HOOK_SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: rootHook }),
			subFolder: undefined,
		},
		{
			path: "/_layout",
			type: LAYOUT_ROUTE,
			endPoint: () => Promise.resolve({ default: { component } }),
			subFolder: undefined,
		},
		{
			path: "/_layout/~server",
			type: LAYOUT_SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: layoutServer }),
			subFolder: undefined,
		},
		{
			path: "/todos",
			type: PAGE_ROUTE,
			endPoint: () => Promise.resolve({ default: { component } }),
			subFolder: undefined,
		},
		{
			path: "/todos/~server",
			type: PAGE_SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: pageServer }),
			subFolder: undefined,
		},
		{
			path: "/slow",
			type: PAGE_ROUTE,
			endPoint: () => Promise.resolve({ default: { component } }),
			subFolder: undefined,
		},
		{
			path: "/slow/~server",
			type: PAGE_SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: deferredServer }),
			subFolder: undefined,
		},
		{
			path: "/api/todos",
			type: SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: todosApi }),
			subFolder: undefined,
		},
		{
			path: "/api/secret",
			type: SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: guardedApi }),
			subFolder: undefined,
		},
	];
	return createServerLoad(new Router().addPages(routes));
}

/** A client action submit, asking to refresh `refresh` (if given). */
function submit(action: string, refresh?: string, reuse?: string[]): ServerEvent {
	const headers: Record<string, string> = { "X-Torpor-Form-Submit": "1" };
	if (refresh) headers[REFRESH_HEADER] = refresh;
	if (reuse) headers[DATA_REUSE_HEADER] = JSON.stringify(reuse);
	return new ServerEvent(
		new Request(`http://localhost/todos?/${action}`, {
			method: "POST",
			body: new FormData(),
			headers,
		}),
	);
}

/** A client command to the todos endpoint, asking to refresh `queries`. */
function call(method: string, queries: string[]): ServerEvent {
	return new ServerEvent(
		new Request("http://localhost/api/todos", {
			method,
			headers: { [QUERIES_HEADER]: JSON.stringify(queries) },
		}),
	);
}

const template = "%COMPONENT_BODY%";

beforeEach(() => {
	count = 0;
	hookCalls.length = 0;
});

test("a successful action sends the refreshed page's data with its result", async () => {
	const load = makeLoad();

	const res = await load(submit("add", "/todos?filter=all"), template);

	expect(res.status).toBe(200);
	expect(res.headers.get(REFRESHED_HEADER)).toBe("1");
	// The action's headers are kept
	expect(res.headers.get("Set-Cookie")).toContain("last=add");
	// The loads ran after the action, so they see its change
	expect(await res.json()).toEqual({
		form: { added: true },
		status: 200,
		data: { loads: [{ layout: true }, { count: 1 }] },
	});
	// The hooks ran around the action, then again for the refreshed page, as
	// they would for its separate data request
	expect(hookCalls).toEqual(["/todos", "/todos"]);
});

test("layouts the client is keeping aren't loaded again", async () => {
	const load = makeLoad();

	const res = await load(submit("add", "/todos", ["/_layout"]), template);

	expect(await res.json()).toEqual({
		form: { added: true },
		status: 200,
		data: { loads: [null, { count: 1 }] },
	});
});

test("an action without a JSON body still refreshes", async () => {
	const load = makeLoad();

	const res = await load(submit("text", "/todos"), template);

	expect(res.headers.get(REFRESHED_HEADER)).toBe("1");
	expect(await res.json()).toEqual({
		status: 200,
		data: { loads: [{ layout: true }, { count: 1 }] },
	});
});

test("without the refresh header the result is sent as it is", async () => {
	const load = makeLoad();

	const res = await load(submit("add"), template);

	expect(res.headers.has(REFRESHED_HEADER)).toBe(false);
	expect(await res.json()).toEqual({ added: true });
});

test("failures, redirects and files aren't refreshed", async () => {
	const load = makeLoad();

	const failed = await load(submit("fail", "/todos"), template);
	expect(failed.status).toBe(422);
	expect(failed.headers.has(REFRESHED_HEADER)).toBe(false);
	expect(await failed.json()).toEqual({ message: "nope" });

	const redirected = await load(submit("away", "/todos"), template);
	expect(redirected.headers.get("X-Torpor-Form-Redirect")).toBe("1");
	expect(redirected.headers.has(REFRESHED_HEADER)).toBe(false);

	const file = await load(submit("file", "/todos"), template);
	expect(file.headers.has(REFRESHED_HEADER)).toBe(false);
	expect(await file.text()).toBe("a,b");
});

test("deferred data and unknown pages fall back to a separate request", async () => {
	const load = makeLoad();

	const deferred = await load(submit("add", "/slow"), template);
	expect(deferred.headers.has(REFRESHED_HEADER)).toBe(false);
	expect(await deferred.json()).toEqual({ added: true });

	const missing = await load(submit("add", "/nowhere"), template);
	expect(missing.headers.has(REFRESHED_HEADER)).toBe(false);

	const offsite = await load(submit("add", "//evil.example/todos"), template);
	expect(offsite.headers.has(REFRESHED_HEADER)).toBe(false);
});

test("a command sends the queries it asked for with its result", async () => {
	const load = makeLoad();

	const res = await load(call("POST", ["/api/todos?filter=open"]), template);

	expect(res.status).toBe(200);
	expect(res.headers.get(REFRESHED_HEADER)).toBe("1");
	expect(await res.json()).toEqual({
		form: { id: 1 },
		status: 200,
		queries: { "/api/todos?filter=open": { count: 1, filter: "open" } },
	});
	// The hooks ran for the command, then for the query
	expect(hookCalls).toEqual(["/api/todos", "/api/todos"]);
});

test("a command without a body sends its status", async () => {
	const load = makeLoad();
	count = 2;

	const res = await load(call("DELETE", ["/api/todos"]), template);

	// A 204 can't carry the queries
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({
		status: 204,
		queries: { "/api/todos": { count: 1, filter: null } },
	});
});

test("a command's other bodies and failures are sent as they are", async () => {
	const load = makeLoad();

	const text = await load(call("PUT", ["/api/todos"]), template);
	expect(text.headers.has(REFRESHED_HEADER)).toBe(false);
	expect(await text.text()).toBe("done");

	const failed = await load(call("PATCH", ["/api/todos"]), template);
	expect(failed.status).toBe(422);
	expect(failed.headers.has(REFRESHED_HEADER)).toBe(false);
});

test("queries that can't be sent are left out", async () => {
	const load = makeLoad();

	const res = await load(
		call("POST", [
			"/api/todos",
			// Guarded by its middleware
			"/api/secret",
			// Not an endpoint
			"/todos",
			"/nowhere",
			"//evil.example/api/todos",
			"https://evil.example/api/todos",
		]),
		template,
	);

	expect((await res.json()).queries).toEqual({ "/api/todos": { count: 1, filter: null } });

	// And with none left, the result is sent as it is
	const none = await load(call("POST", ["/api/secret"]), template);
	expect(none.headers.has(REFRESHED_HEADER)).toBe(false);
	expect(await none.json()).toEqual({ id: 2 });
});

test("an action sends the queries it asked for, with or without the page's data", async () => {
	const load = makeLoad();

	const queriesOnly = submit("add");
	queriesOnly.request.headers.set(QUERIES_HEADER, JSON.stringify(["/api/todos"]));
	const res = await load(queriesOnly, template);
	expect(await res.json()).toEqual({
		form: { added: true },
		status: 200,
		queries: { "/api/todos": { count: 1, filter: null } },
	});

	const both = submit("add", "/todos");
	both.request.headers.set(QUERIES_HEADER, JSON.stringify(["/api/todos"]));
	expect(await (await load(both, template)).json()).toEqual({
		form: { added: true },
		status: 200,
		data: { loads: [{ layout: true }, { count: 2 }] },
		queries: { "/api/todos": { count: 2, filter: null } },
	});
});
