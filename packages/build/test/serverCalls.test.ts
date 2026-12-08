// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { DATA_REUSE_HEADER, REFRESH_HEADER, REFRESHED_HEADER } from "../src/dataRequest";
import navigate from "../src/nav/navigate";
import { action, command, query } from "../src/nav/serverCalls";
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
