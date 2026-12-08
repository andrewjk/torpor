// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
	DATA_REUSE_HEADER,
	QUERIES_HEADER,
	QUERY_BATCH_HEADER,
	REFRESH_HEADER,
	REFRESHED_HEADER,
} from "../src/dataRequest";
import { $run } from "@torpor/view";
import invalidate from "../src/nav/invalidate";
import navigate from "../src/nav/navigate";
import { invalidateQueries } from "../src/nav/queryCache";
import { action, command, isOptimistic, override, query, queryRef } from "../src/nav/serverCalls";
import { normalizeI18n } from "../src/site/locale";
import client from "../src/state/client";
import type PageServerEndPoint from "../src/types/PageServerEndPoint";

vi.mock("../src/nav/navigate", () => ({ default: vi.fn() }));
const navigateMock = vi.mocked(navigate);

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

beforeEach(() => {
	// `invalidate()` reloads the page, which navigates
	navigateMock.mockResolvedValue({ type: "rendered" });
});

afterEach(() => {
	fetchMock.mockReset();
	navigateMock.mockReset();
	client.i18n = undefined;
	client.locale = undefined;
	client.layoutStack = [];
	client.prefetchedServerData = {};
});

const jsonResponse = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});

describe("query", () => {
	test("gets the endpoint with its params and query filled in", async () => {
		fetchMock.mockResolvedValue(jsonResponse({ id: "5" }));
		const result = await query<any>("/api/posts/[id]", {
			params: { id: 5 },
			query: { sort: "asc", tags: ["a", "b"] },
		});
		const [url, options] = fetchMock.mock.calls[0];
		expect(url).toBe("/api/posts/5?sort=asc&tags=a&tags=b");
		expect(options.method).toBe("GET");
		expect(result).toEqual({ id: "5" });
	});

	test("throws for a failed request", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 404 }));
		await expect(query<any>("/api/posts")).rejects.toThrow("404");
	});
});

describe("command", () => {
	test("sends the body as JSON with the method's verb", async () => {
		fetchMock.mockResolvedValue(jsonResponse({ title: "Hi" }));
		const result = await command<any>("/api/posts/[id]", { id: "5" }).patch({
			body: { title: "Hi" },
		});
		const [url, options] = fetchMock.mock.calls[0];
		expect(url).toBe("/api/posts/5");
		expect(options.method).toBe("PATCH");
		expect(options.body).toBe('{"title":"Hi"}');
		expect(result).toEqual({ title: "Hi" });
	});

	test("del sends a DELETE", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
		await command<any>("/api/posts/[id]", { id: "5" }).del();
		expect(fetchMock.mock.calls[0][1].method).toBe("DELETE");
	});

	test("doesn't reload the page", async () => {
		fetchMock.mockResolvedValue(jsonResponse({}));
		await command<any>("/api/posts").post({ body: {} });
		expect(navigateMock).not.toHaveBeenCalled();
	});
});

describe("action", () => {
	test("posts the form to the action, as a client submit", async () => {
		fetchMock.mockResolvedValue(jsonResponse({ saved: true }));
		const result = await action<PageServerEndPoint>("/posts/[id]", { id: 5 }).save({
			form: { title: "Hi", tags: ["a", "b"], draft: false, skip: undefined },
		});
		const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe("/posts/5?/save");
		expect(options.method).toBe("POST");
		expect((options.headers as Record<string, string>)["X-Torpor-Form-Submit"]).toBe("1");
		const body = options.body as FormData;
		expect(body.get("title")).toBe("Hi");
		expect(body.getAll("tags")).toEqual(["a", "b"]);
		expect(body.get("draft")).toBe("false");
		expect(body.has("skip")).toBe(false);
		expect(result).toEqual({ ok: true, status: 200, data: { saved: true } });
	});

	test("reloads the page after a successful action", async () => {
		client.loadCache.set("/posts", { time: 0, data: {} } as any);
		fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
		await action<PageServerEndPoint>("/posts").default();
		expect(client.loadCache.size).toBe(0);
		expect(navigateMock).toHaveBeenCalledTimes(1);
	});

	test("asks for the current page's data, and keeps what comes back for the reload", async () => {
		window.history.replaceState(null, "", "/todos?filter=all");
		client.layoutStack = [{ path: "/_layout", data: {}, reuse: true, slotRegion: null }];
		fetchMock.mockResolvedValue(
			new Response(
				JSON.stringify({ form: { added: true }, data: { loads: [null, { count: 1 }] } }),
				{
					status: 200,
					headers: { "Content-Type": "application/json", [REFRESHED_HEADER]: "1" },
				},
			),
		);
		let primed: unknown;
		navigateMock.mockImplementation(async () => {
			// What the reload's data request will find, instead of fetching
			primed = client.prefetchedServerData["/todos?filter=all"];
			return { type: "rendered" };
		});

		const result = await action<PageServerEndPoint>("/todos").add();

		const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
		expect(headers[REFRESH_HEADER]).toBe("/todos?filter=all");
		expect(headers[DATA_REUSE_HEADER]).toBe('["/_layout"]');
		expect(result).toEqual({ ok: true, status: 200, data: { added: true } });
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(primed).toEqual({ loads: [null, { count: 1 }] });
		window.history.replaceState(null, "", "/");
	});

	test("doesn't ask for the page's data with refresh: false", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
		await action<PageServerEndPoint>("/posts").save({ refresh: false });
		const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
		expect(headers[REFRESH_HEADER]).toBeUndefined();
	});

	test("doesn't reload with refresh: false", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
		await action<PageServerEndPoint>("/posts").save({ refresh: false });
		expect(navigateMock).not.toHaveBeenCalled();
	});

	test("resolves a failure with its issues, without reloading", async () => {
		const failure = { message: "Invalid", issues: [{ message: "Required", path: ["title"] }] };
		fetchMock.mockResolvedValue(jsonResponse(failure, 422));
		const result = await action<PageServerEndPoint>("/posts").save({ form: {} });
		expect(result).toEqual({ ok: false, status: 422, data: failure });
		expect(navigateMock).not.toHaveBeenCalled();
	});

	test("follows a redirect", async () => {
		fetchMock.mockResolvedValue(
			new Response(null, {
				status: 200,
				headers: { "X-Torpor-Form-Redirect": "1", Location: "/posts/9" },
			}),
		);
		const result = await action<PageServerEndPoint>("/posts").save();
		expect(result).toEqual({ ok: true, status: 200, data: undefined, location: "/posts/9" });
		expect(navigateMock.mock.calls[0][0].toString()).toBe("http://localhost:3000/posts/9");
	});

	test("throws for a server error", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
		await expect(action<PageServerEndPoint>("/posts").save()).rejects.toThrow("500");
	});

	test("posts in the page's locale", async () => {
		client.i18n = normalizeI18n({ locales: ["en", "fr"], defaultLocale: "en" });
		client.locale = "fr";
		fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
		await action<PageServerEndPoint>("/posts").save({ refresh: false });
		expect(fetchMock.mock.calls[0][0]).toBe("/fr/posts?/save");
	});

	test("the callers object isn't mistaken for a promise", async () => {
		const calls = action<PageServerEndPoint>("/posts");
		// oxlint-disable-next-line await-thenable -- the point of the test
		expect(await calls).toBe(calls);
	});
});

describe("query caching", () => {
	afterEach(() => {
		invalidateQueries(() => true);
	});

	test("calls for the same url share a request in flight", async () => {
		fetchMock.mockImplementation(async () => jsonResponse({ id: "5" }));
		const [a, b] = await Promise.all([
			query<any>("/api/posts/[id]", { params: { id: 5 } }),
			query<any>("/api/posts/[id]", { params: { id: 5 } }),
		]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(a).toEqual({ id: "5" });
		expect(b).toEqual({ id: "5" });

		// Without a staleTime, the result isn't kept once it has settled
		await query<any>("/api/posts/[id]", { params: { id: 5 } });
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	test("different queries don't share", async () => {
		fetchMock.mockImplementation(async () => jsonResponse({}));
		await Promise.all([
			query<any>("/api/posts", { query: { page: 1 } }),
			query<any>("/api/posts", { query: { page: 2 } }),
		]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	test("a result is kept for its staleTime", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		fetchMock.mockImplementation(async () => jsonResponse({ n: 1 }));
		await query<any>("/api/posts", { staleTime: 1000 });
		await query<any>("/api/posts", { staleTime: 1000 });
		expect(fetchMock).toHaveBeenCalledTimes(1);

		vi.setSystemTime(Date.now() + 1001);
		await query<any>("/api/posts", { staleTime: 1000 });
		expect(fetchMock).toHaveBeenCalledTimes(2);
		vi.useRealTimers();
	});

	test("a failure isn't kept", async () => {
		fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
		await expect(query<any>("/api/posts", { staleTime: 1000 })).rejects.toThrow("500");
		fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true }));
		expect(await query<any>("/api/posts", { staleTime: 1000 })).toEqual({ ok: true });
	});

	test("callers sharing a raw response each get their own", async () => {
		fetchMock.mockResolvedValue(new Response("text"));
		const [a, b] = (await Promise.all([query<any>("/api/raw"), query<any>("/api/raw")])) as [
			Response,
			Response,
		];
		expect(await a.text()).toBe("text");
		expect(await b.text()).toBe("text");
	});

	test("invalidate drops matching results and re-runs the readers", async () => {
		fetchMock.mockImplementation(async () => jsonResponse({}));
		let runs = 0;
		$run(() => {
			runs++;
			// (Later tests re-run it with their own fetch mocks, or none)
			query<any>("/api/posts", { staleTime: 60_000 }).catch(() => {});
		});
		await Promise.resolve();
		expect(runs).toBe(1);
		expect(fetchMock).toHaveBeenCalledTimes(1);

		// Another url doesn't touch it
		await invalidate("/api/other");
		expect(runs).toBe(1);

		await invalidate("/api/posts");
		expect(runs).toBe(2);
		// Its kept result was dropped, so the re-run fetched again
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	test("a successful action re-runs every query", async () => {
		fetchMock.mockImplementation(async () => jsonResponse({}));
		let runs = 0;
		$run(() => {
			runs++;
			// (Later tests re-run it with their own fetch mocks, or none)
			query<any>("/api/posts", { staleTime: 60_000 }).catch(() => {});
		});
		await action<PageServerEndPoint>("/posts").save({ refresh: false });
		expect(runs).toBe(1);

		await action<PageServerEndPoint>("/posts").save();
		expect(runs).toBe(2);
	});
});

describe("optimistic updates", () => {
	afterEach(() => {
		invalidateQueries(() => true);
	});

	// Each test reads its own url, as earlier tests' readers re-run when
	// queries are invalidated
	let url = "";
	beforeEach(() => {
		url = `/api/posts${++tests}`;
	});
	let tests = 0;

	const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

	/** Serves GETs from `posts`, and holds other requests until released. */
	function serve(posts: { value: number[] }) {
		const held: ((response: Response) => void)[] = [];
		fetchMock.mockImplementation((_url: string, init?: RequestInit) =>
			(init?.method ?? "GET") === "GET"
				? Promise.resolve(jsonResponse(posts.value))
				: new Promise<Response>((resolve) => held.push(resolve)),
		);
		return held;
	}

	/** Reads the posts query in an effect, recording each result. */
	async function readPosts(): Promise<unknown[]> {
		const seen: unknown[] = [];
		$run(() => {
			query<any>(url, { staleTime: 60_000 }).then(
				(value) => seen.push(value),
				() => {},
			);
		});
		await flush();
		return seen;
	}

	const add = (n: number) => override<any>(url, (list: number[]) => [...list, n]);

	test("a command shows its update while it runs, then reloads", async () => {
		const posts = { value: [1] };
		const held = serve(posts);
		const seen = await readPosts();
		expect(seen.at(-1)).toEqual([1]);

		const call = command<any>(url).post({ body: { n: 2 }, optimistic: [add(2)] });
		await flush();
		// The update applied to the last result, without a request
		expect(seen.at(-1)).toEqual([1, 2]);
		expect(fetchMock).toHaveBeenCalledTimes(2);

		posts.value = [1, 2, 3];
		held[0](jsonResponse({}));
		await call;
		await flush();
		// It succeeded, so the query reloaded
		expect(seen.at(-1)).toEqual([1, 2, 3]);
		expect(fetchMock).toHaveBeenCalledTimes(3);
	});

	test("a failed command drops its update", async () => {
		const held = serve({ value: [1] });
		const seen = await readPosts();

		const call = command<any>(url).post({ body: { n: 2 }, optimistic: [add(2)] });
		await flush();
		expect(seen.at(-1)).toEqual([1, 2]);

		held[0](new Response(null, { status: 500 }));
		await expect(call).rejects.toThrow("500");
		await flush();
		// Back to the last result, which the update didn't change
		expect(seen.at(-1)).toEqual([1]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	test("updates stack, and each is dropped on its own", async () => {
		const held = serve({ value: [1] });
		const seen = await readPosts();

		const first = command<any>(url).post({ optimistic: [add(2)] });
		const second = command<any>(url).post({ optimistic: [add(3)] });
		await flush();
		expect(seen.at(-1)).toEqual([1, 2, 3]);

		held[0](new Response(null, { status: 500 }));
		await expect(first).rejects.toThrow("500");
		await flush();
		expect(seen.at(-1)).toEqual([1, 3]);

		held[1](new Response(null, { status: 500 }));
		await expect(second).rejects.toThrow("500");
		await flush();
		expect(seen.at(-1)).toEqual([1]);
	});

	test("an action that fails (4xx) drops its update", async () => {
		const held = serve({ value: [1] });
		const seen = await readPosts();

		const call = action<PageServerEndPoint>("/posts").add({
			form: { n: 2 },
			refresh: false,
			optimistic: [add(2)],
		});
		await flush();
		expect(seen.at(-1)).toEqual([1, 2]);

		held[0](jsonResponse({ message: "No" }, 400));
		expect((await call).ok).toBe(false);
		await flush();
		expect(seen.at(-1)).toEqual([1]);
	});

	test("isOptimistic is true until the query has reloaded", async () => {
		const posts = { value: [1] };
		const held = serve(posts);
		const seen = await readPosts();
		const flags: boolean[] = [];
		$run(() => {
			flags.push(isOptimistic<any>(url));
		});
		expect(flags.at(-1)).toBe(false);

		const call = command<any>(url).post({ optimistic: [add(2)] });
		await flush();
		expect(flags.at(-1)).toBe(true);

		// Hold the reload, to see that the flag waits for it
		let reload!: (response: Response) => void;
		fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => (reload = resolve)));
		held[0](jsonResponse({}));
		await call;
		await flush();
		expect(flags.at(-1)).toBe(true);
		expect(seen.at(-1)).toEqual([1, 2]);

		reload(jsonResponse([1, 2]));
		await flush();
		expect(flags.at(-1)).toBe(false);
		expect(seen.at(-1)).toEqual([1, 2]);
		// Readers shared the reload
		expect(fetchMock).toHaveBeenCalledTimes(3);
	});

	test("isOptimistic is false again when the call fails", async () => {
		const held = serve({ value: [1] });
		await readPosts();
		const call = command<any>(url).post({ optimistic: [add(2)] });
		expect(isOptimistic<any>(url)).toBe(true);
		held[0](new Response(null, { status: 500 }));
		await expect(call).rejects.toThrow("500");
		expect(isOptimistic<any>(url)).toBe(false);
	});

	test("updates still held apply to the reloaded result", async () => {
		const posts = { value: [1] };
		const held = serve(posts);
		const seen = await readPosts();

		const first = command<any>(url).post({ optimistic: [add(2)] });
		const second = command<any>(url).post({ optimistic: [add(3)] });
		await flush();
		expect(seen.at(-1)).toEqual([1, 2, 3]);

		posts.value = [1, 2];
		held[0](jsonResponse({}));
		await first;
		await flush();
		expect(seen.at(-1)).toEqual([1, 2, 3]);
		expect(isOptimistic<any>(url)).toBe(true);

		posts.value = [1, 2, 3];
		held[1](jsonResponse({}));
		await second;
		await flush();
		expect(seen.at(-1)).toEqual([1, 2, 3]);
		expect(isOptimistic<any>(url)).toBe(false);
	});

	test("an update only changes the query with its params and query", async () => {
		serve({ value: [1] });
		const seen = await readPosts();
		void command<any>(url).post({
			optimistic: [override<any>(url, () => [], { query: { page: 2 } })],
		});
		await flush();
		expect(seen.at(-1)).toEqual([1]);
	});
});

describe("refreshing chosen queries", () => {
	afterEach(() => {
		invalidateQueries(() => true);
	});

	let url = "";
	let tests = 0;
	beforeEach(() => {
		url = `/api/items${++tests}`;
	});

	const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

	const refreshed = (body: unknown) =>
		new Response(JSON.stringify(body), {
			headers: { "Content-Type": "application/json", [REFRESHED_HEADER]: "1" },
		});

	/** Reads the query in an effect, recording each result. */
	async function readItems(): Promise<unknown[]> {
		const seen: unknown[] = [];
		$run(() => {
			query<any>(url).then(
				(value) => seen.push(value),
				() => {},
			);
		});
		await flush();
		return seen;
	}

	const sent = (index: number) => new Headers(fetchMock.mock.calls[index][1]?.headers);

	test("a command's queries come back with its result", async () => {
		fetchMock.mockImplementationOnce(async () => jsonResponse([1]));
		const seen = await readItems();
		expect(seen.at(-1)).toEqual([1]);

		fetchMock.mockImplementationOnce(async () =>
			refreshed({ form: { id: 2 }, status: 200, queries: { [url]: [1, 2] } }),
		);
		const result = await command<any>(url).post({
			body: { n: 2 },
			queries: [queryRef<any>(url)],
		});
		expect(sent(1).get(QUERIES_HEADER)).toBe(JSON.stringify([url]));
		// The JSON body still goes as JSON
		expect(sent(1).get("Content-Type")).toBe("application/json");
		expect(result).toEqual({ id: 2 });

		await flush();
		// The reader re-ran with the result that came back, without a request
		expect(seen.at(-1)).toEqual([1, 2]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	test("a command without a body resolves with its status", async () => {
		fetchMock.mockImplementationOnce(async () => refreshed({ status: 204, queries: {} }));
		const result = (await command<any>(url).del({ queries: [queryRef<any>(url)] })) as Response;
		expect(result).toBeInstanceOf(Response);
		expect(result.status).toBe(204);
	});

	test("queries that didn't come back are reloaded", async () => {
		fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
			init?.method === "POST" ? jsonResponse({ id: 2 }) : jsonResponse([1]),
		);
		const seen = await readItems();
		await command<any>(url).post({ queries: [queryRef<any>(url)] });
		await flush();
		expect(seen).toHaveLength(2);
		expect(fetchMock).toHaveBeenCalledTimes(3);
	});

	test("optimistic queries come back with the result too", async () => {
		fetchMock.mockImplementationOnce(async () => jsonResponse([1]));
		const seen = await readItems();

		let release!: (response: Response) => void;
		fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => (release = resolve)));
		const call = command<any>(url).post({
			optimistic: [override<any>(url, (list: number[]) => [...list, 2])],
		});
		await flush();
		expect(seen.at(-1)).toEqual([1, 2]);
		expect(sent(1).get(QUERIES_HEADER)).toBe(JSON.stringify([url]));

		release(refreshed({ form: {}, status: 200, queries: { [url]: [1, 2] } }));
		await call;
		await flush();
		expect(seen.at(-1)).toEqual([1, 2]);
		// No reload request, and the update is confirmed
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(isOptimistic<any>(url)).toBe(false);
	});

	test("an action's queries come back with its result", async () => {
		fetchMock.mockImplementationOnce(async () => jsonResponse([1]));
		const seen = await readItems();

		fetchMock.mockImplementationOnce(async () =>
			refreshed({ form: { added: true }, status: 200, queries: { [url]: [1, 2] } }),
		);
		const result = await action<PageServerEndPoint>("/posts").add({
			refresh: false,
			queries: [queryRef<any>(url)],
		});
		expect(sent(1).get(QUERIES_HEADER)).toBe(JSON.stringify([url]));
		expect(result).toEqual({ ok: true, status: 200, data: { added: true } });
		await flush();
		expect(seen.at(-1)).toEqual([1, 2]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	test("a refreshing action keeps the queries that came back", async () => {
		fetchMock.mockImplementationOnce(async () => jsonResponse([1]));
		const seen = await readItems();

		fetchMock.mockImplementationOnce(async () =>
			refreshed({ form: {}, status: 200, queries: { [url]: [1, 2] } }),
		);
		await action<PageServerEndPoint>("/posts").add({ queries: [queryRef<any>(url)] });
		await flush();
		// Every query was invalidated except the one that came back, so it
		// wasn't asked for again (earlier tests' readers were)
		expect(seen.at(-1)).toEqual([1, 2]);
		expect(fetchMock.mock.calls.filter(([target]) => String(target).endsWith(url))).toHaveLength(1);
	});
});

describe("batched queries", () => {
	afterEach(() => {
		invalidateQueries(() => true);
	});

	const batchResponse = (results: unknown) => jsonResponse({ results });

	test("batched queries made together go in one request", async () => {
		fetchMock.mockImplementationOnce(async () =>
			batchResponse({
				"/api/users/1": { status: 200, data: { id: 1 } },
				"/api/users/2": { status: 200, data: { id: 2 } },
			}),
		);

		const [one, two, again] = await Promise.all([
			query<any>("/api/users/[id]", { params: { id: 1 }, batch: true }),
			query<any>("/api/users/[id]", { params: { id: 2 }, batch: true }),
			// Shares the first's request, as any query does
			query<any>("/api/users/[id]", { params: { id: 1 }, batch: true }),
		]);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [target, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(target).toBe("/~queries");
		expect(init.method).toBe("POST");
		expect(new Headers(init.headers).get(QUERY_BATCH_HEADER)).toBe("1");
		expect(JSON.parse(init.body as string)).toEqual(["/api/users/1", "/api/users/2"]);
		expect(one).toEqual({ id: 1 });
		expect(two).toEqual({ id: 2 });
		expect(again).toEqual({ id: 1 });
	});

	test("a batched query on its own is a plain request", async () => {
		fetchMock.mockImplementationOnce(async () => jsonResponse({ id: 1 }));
		expect(await query<any>("/api/users/[id]", { params: { id: 1 }, batch: true })).toEqual({
			id: 1,
		});
		expect(fetchMock.mock.calls[0][0]).toBe("/api/users/1");
	});

	test("failed queries throw, and raw ones are asked for on their own", async () => {
		fetchMock
			.mockImplementationOnce(async () =>
				batchResponse({
					"/api/a": { status: 404 },
					"/api/b": { status: 200, raw: true },
				}),
			)
			.mockImplementationOnce(async () => new Response("plain"));

		const [a, b] = await Promise.allSettled([
			query<any>("/api/a", { batch: true }),
			query<any>("/api/b", { batch: true }),
		]);

		expect(a).toMatchObject({
			status: "rejected",
			reason: new Error("API GET /api/a failed: 404"),
		});
		expect(b.status).toBe("fulfilled");
		expect(await (b as PromiseFulfilledResult<Response>).value.text()).toBe("plain");
		expect(fetchMock.mock.calls[1][0]).toBe("/api/b");
	});

	test("when the batch request fails, each query is sent on its own", async () => {
		fetchMock.mockImplementation(async (target: string) =>
			target === "/~queries" ? new Response(null, { status: 404 }) : jsonResponse({ target }),
		);

		const results = await Promise.all([
			query<any>("/api/a", { batch: true }),
			query<any>("/api/b", { batch: true }),
		]);

		expect(results).toEqual([{ target: "/api/a" }, { target: "/api/b" }]);
		expect(fetchMock).toHaveBeenCalledTimes(3);
	});

	test("queries with their own fetch options aren't batched", async () => {
		fetchMock.mockImplementation(async () => jsonResponse({}));
		await Promise.all([
			query<any>("/api/a", { batch: true, init: { cache: "no-store" } }),
			query<any>("/api/b", { batch: true, init: { cache: "no-store" } }),
		]);
		expect(fetchMock.mock.calls.map(([target]) => target)).toEqual(["/api/a", "/api/b"]);
	});
});

describe("pending calls", () => {
	test("an action caller counts its calls in flight, reactively", async () => {
		let release!: (response: Response) => void;
		fetchMock.mockImplementation(
			() =>
				new Promise<Response>((resolve) => {
					release = resolve;
				}),
		);
		const seen: number[] = [];
		$run(() => {
			seen.push(action<PageServerEndPoint>("/posts").save.pending);
		});

		const call = action<PageServerEndPoint>("/posts").save({ refresh: false });
		// Another caller for the same action sees it too
		expect(action<PageServerEndPoint>("/posts").save.pending).toBe(1);
		// A different action doesn't
		expect(action<PageServerEndPoint>("/posts").remove.pending).toBe(0);

		release(new Response(null, { status: 200 }));
		await call;
		expect(action<PageServerEndPoint>("/posts").save.pending).toBe(0);
		expect(seen).toEqual([0, 1, 0]);
	});

	test("a failed call stops counting", async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 500 }));
		const patch = command<any>("/api/posts").patch;
		await expect(patch()).rejects.toThrow("500");
		expect(patch.pending).toBe(0);
	});
});
