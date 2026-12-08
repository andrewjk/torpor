import { beforeEach, expect, test, vi } from "vite-plus/test";
import { QUERY_BATCH_HEADER, QUERY_BATCH_PATH } from "../src/dataRequest";
import ok from "../src/response/ok";
import ServerEvent from "../src/server/ServerEvent";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import type ServerHook from "../src/types/ServerHook";
import { HOOK_SERVER_ROUTE, SERVER_ROUTE } from "../src/types/RouteType";

const hookCalls: string[] = [];

const rootHook: ServerHook = {
	enter: (ev) => {
		hookCalls.push(ev.url.pathname + ev.url.search);
	},
};

const users = {
	get: vi.fn(async ({ params }: any) => ok({ id: params.id, single: true })),
	getBatch: vi.fn(async (events: any[]) =>
		events.map(({ params }) => (params.id === "0" ? undefined : ok({ id: params.id }))),
	),
};

const posts = {
	get: async ({ url }: any) => ok({ page: url.searchParams.get("page") }),
};

const text = {
	get: async () => new Response("plain"),
};

const secret = {
	get: async () => ok({ secret: true }),
	middleware: [{ enter: () => new Response("Forbidden", { status: 403 }) }],
};

const broken = {
	get: async () => ok({}),
	getBatch: async () => {
		throw new Error("db down");
	},
};

function route(path: string, endPoint: object): ManifestRoute {
	return {
		path,
		type: SERVER_ROUTE,
		endPoint: () => Promise.resolve({ default: endPoint }),
		subFolder: undefined,
	};
}

function makeLoad() {
	const routes: ManifestRoute[] = [
		{
			path: "/_hook/~server",
			type: HOOK_SERVER_ROUTE,
			endPoint: () => Promise.resolve({ default: rootHook }),
			subFolder: undefined,
		},
		route("/api/users/[id]", users),
		route("/api/posts", posts),
		route("/api/text", text),
		route("/api/secret", secret),
		route("/api/broken/[id]", broken),
	];
	return createServerLoad(new Router().addPages(routes));
}

function batch(keys: unknown, header = true): ServerEvent {
	return new ServerEvent(
		new Request(`http://localhost${QUERY_BATCH_PATH}`, {
			method: "POST",
			headers: header ? { [QUERY_BATCH_HEADER]: "1" } : {},
			body: JSON.stringify(keys),
		}),
	);
}

beforeEach(() => {
	hookCalls.length = 0;
	users.get.mockClear();
	users.getBatch.mockClear();
});

test("a batch runs each query through its hooks, and sends their results", async () => {
	const load = makeLoad();

	const res = await load(batch(["/api/posts?page=1", "/api/posts?page=2"]));

	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({
		results: {
			"/api/posts?page=1": { status: 200, data: { page: "1" } },
			"/api/posts?page=2": { status: 200, data: { page: "2" } },
		},
	});
	expect(hookCalls).toEqual(["/api/posts?page=1", "/api/posts?page=2"]);
});

test("an endpoint's getBatch answers its queries in one call", async () => {
	const load = makeLoad();

	const res = await load(batch(["/api/users/1", "/api/users/2", "/api/posts", "/api/users/0"]));

	expect(users.getBatch).toHaveBeenCalledTimes(1);
	expect(users.getBatch.mock.calls[0][0].map((event: any) => event.params.id)).toEqual([
		"1",
		"2",
		"0",
	]);
	expect(users.get).not.toHaveBeenCalled();
	expect((await res.json()).results).toEqual({
		"/api/users/1": { status: 200, data: { id: "1" } },
		"/api/users/2": { status: 200, data: { id: "2" } },
		"/api/posts": { status: 200, data: { page: null } },
		// No response is an empty ok
		"/api/users/0": { status: 200, raw: true },
	});
});

test("a request that isn't batched still goes to get", async () => {
	const load = makeLoad();
	const res = await load(new ServerEvent(new Request("http://localhost/api/users/5")));
	expect(await res.json()).toEqual({ id: "5", single: true });
	expect(users.getBatch).not.toHaveBeenCalled();
});

test("queries that can't be answered in the batch say so", async () => {
	const load = makeLoad();

	const res = await load(
		batch(["/api/text", "/api/secret", "/api/nowhere", "/api/broken/1", "//evil.example/x"]),
	);

	expect((await res.json()).results).toEqual({
		"/api/text": { status: 200, raw: true },
		"/api/secret": { status: 403 },
		"/api/nowhere": { status: 404 },
		"/api/broken/1": { status: 500 },
	});
});

test("a batch must be a JSON array, posted with the batch header", async () => {
	const load = makeLoad();

	const invalid = await load(
		new ServerEvent(
			new Request(`http://localhost${QUERY_BATCH_PATH}`, {
				method: "POST",
				headers: { [QUERY_BATCH_HEADER]: "1" },
				body: "nope",
			}),
		),
	);
	expect(invalid.status).toBe(400);

	const unmarked = await load(batch(["/api/posts"], false));
	expect(unmarked.status).toBe(404);
});
