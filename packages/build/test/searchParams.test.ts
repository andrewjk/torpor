import { expect, test } from "vite-plus/test";
import { DATA_REQUEST_HEADER } from "../src/dataRequest";
import ServerEvent from "../src/server/ServerEvent";
import Router from "../src/site/Router";
import { createServerLoad } from "../src/site/serverHandlers";
import type ManifestRoute from "../src/types/ManifestRoute";
import type PageServerEndPoint from "../src/types/PageServerEndPoint";
import { PAGE_ROUTE, PAGE_SERVER_ROUTE } from "../src/types/RouteType";
import type { StandardSchemaV1 } from "../src/types/StandardSchema";
import validateSearch from "../src/validation/search";

/**
 * A search schema with a numeric `page` param that defaults to 1. A param
 * that isn't a number is invalid.
 */
const searchSchema: StandardSchemaV1<Record<string, unknown>, { page: number }> = {
	"~standard": {
		version: 1,
		vendor: "test",
		validate: (value) => {
			const raw = (value as { page?: unknown }).page;
			if (raw === undefined) return { value: { page: 1 } };
			const page = Number(raw);
			if (Number.isNaN(page)) {
				return { issues: [{ message: "page must be a number", path: ["page"] }] };
			}
			return { value: { page } };
		},
		types: { input: undefined as any, output: undefined as any },
	},
};

const component = () => ({ body: "", head: "" });

function routes(clientLoads: unknown[] = []): ManifestRoute[] {
	return [
		{
			path: "/posts",
			type: PAGE_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: {
						component,
						search: searchSchema,
						load: (ev: { search: unknown }) => {
							clientLoads.push(ev.search);
						},
					},
				}),
			subFolder: undefined,
		},
		{
			path: "/posts/~server",
			type: PAGE_SERVER_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: {
						load: async (ev) => Response.json({ search: ev.search }),
					} satisfies PageServerEndPoint,
				}),
			subFolder: undefined,
		},
	];
}

function dataEvent(path: string): ServerEvent {
	const req = new Request(`http://localhost${path}`, {
		headers: { [DATA_REQUEST_HEADER]: "1" },
	});
	return new ServerEvent(req);
}

test("validateSearch returns the raw params without a schema", async () => {
	const result = await validateSearch(undefined, new URLSearchParams("a=1&b=2&b=3"));
	expect(result.ok).toBe(true);
	expect({ ...result.search }).toEqual({ a: "1", b: ["2", "3"] });
});

test("validateSearch returns the schema's output", async () => {
	expect(await validateSearch(searchSchema, new URLSearchParams("page=3"))).toEqual({
		ok: true,
		search: { page: 3 },
	});
	expect(await validateSearch(searchSchema, new URLSearchParams())).toEqual({
		ok: true,
		search: { page: 1 },
	});
});

test("validateSearch reports invalid params", async () => {
	const result = await validateSearch(searchSchema, new URLSearchParams("page=x"));
	expect(result.ok).toBe(false);
	expect({ ...result.search }).toEqual({ page: "x" });
	if (!result.ok) expect(result.message).toBe("Invalid search params: page");
});

test("a server load gets the page's validated search params", async () => {
	const load = createServerLoad(new Router().addPages(routes()));

	const res = await load(dataEvent("/posts/~server?page=2"), "%COMPONENT_BODY%");

	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ loads: [{ search: { page: 2 } }] });
});

test("invalid search params are a bad request", async () => {
	const load = createServerLoad(new Router().addPages(routes()));

	const res = await load(dataEvent("/posts/~server?page=x"), "%COMPONENT_BODY%");

	expect(res.status).toBe(400);
});

test("a page render validates its search params", async () => {
	const clientLoads: unknown[] = [];
	const load = createServerLoad(new Router().addPages(routes(clientLoads)));

	const ok = await load(new ServerEvent(new Request("http://localhost/posts")), "%COMPONENT_BODY%");
	expect(ok.status).toBe(200);
	// The client load runs on the server too, with the schema's defaults
	expect(clientLoads).toEqual([{ page: 1 }]);

	const bad = await load(
		new ServerEvent(new Request("http://localhost/posts?page=x")),
		"%COMPONENT_BODY%",
	);
	expect(bad.status).toBe(400);
});
