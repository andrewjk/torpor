// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { QUERIES_HEADER } from "../src/dataRequest";
import navigate from "../src/nav/navigate";
import { remote } from "../src/nav/remote";

vi.mock("../src/nav/navigate", () => ({ default: vi.fn() }));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

beforeEach(() => {
	vi.mocked(navigate).mockResolvedValue({ type: "rendered" });
});

afterEach(() => {
	fetchMock.mockReset();
});

const jsonResponse = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});

test("get queries the endpoint with its params, through the cache", async () => {
	fetchMock.mockImplementation(async () => jsonResponse({ id: "5" }));
	const post = remote<any>("/api/remote/[id]", { id: 5 });
	const [first, second] = await Promise.all([
		post.get({ query: { sort: "asc" } }),
		post.get({ query: { sort: "asc" } }),
	]);
	expect(first).toEqual({ id: "5" });
	expect(second).toEqual({ id: "5" });
	// One request, shared while in flight
	expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/remote/5?sort=asc"]);
});

test("commands go to the endpoint, and share their pending counts", async () => {
	let finish!: (response: Response) => void;
	fetchMock.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
	const post = remote<any>("/api/remote/[id]", { id: "a b" });
	const call = post.patch({ body: { title: "Hi" } });
	expect(post.patch.pending).toBe(1);
	expect(post.patch).toBe(post.patch);
	finish(jsonResponse({ title: "Hi" }));
	expect(await call).toEqual({ title: "Hi" });
	expect(post.patch.pending).toBe(0);
	const [url, options] = fetchMock.mock.calls[0];
	expect(url).toBe("/api/remote/a%20b");
	expect(options.method).toBe("PATCH");
	expect(options.body).toBe(JSON.stringify({ title: "Hi" }));
});

test("refs and overrides name the endpoint's query", async () => {
	const post = remote<any>("/api/remote/[id]", { id: 5 });
	expect(post.ref()).toEqual({ key: "/api/remote/5" });
	expect(post.ref({ query: { sort: "asc" } })).toEqual({ key: "/api/remote/5?sort=asc" });
	const update = (current: any) => current;
	expect(post.override(update)).toEqual({ key: "/api/remote/5", update });
	expect(post.isOptimistic()).toBe(false);

	fetchMock.mockImplementation(async () => jsonResponse({}));
	await post.del({ queries: [post.ref()] });
	expect(new Headers(fetchMock.mock.calls[0][1].headers).get(QUERIES_HEADER)).toBe(
		JSON.stringify(["/api/remote/5"]),
	);
});

test("a page's actions and forms", async () => {
	fetchMock.mockImplementation(async () => jsonResponse({ saved: true }));
	const page = remote<any>("/remote/[id]", { id: 5 });
	const result = await page.actions.save({ form: { title: "Hi" }, refresh: false });
	expect(result).toMatchObject({ ok: true, data: { saved: true } });
	expect(fetchMock.mock.calls[0][0]).toBe("/remote/5?/save");
	expect(page.actions).toBe(page.actions);
	// Posting to the page, wherever the form is
	expect(page.forms.save.action).toBe("/remote/5?/save");
	expect(page.forms.save.fields.title).toBe("title");
});
