import { expect, test } from "vite-plus/test";
import env from "../src/env";
import { ok } from "../src/response";
import { db } from "../src/services";
import Site from "../src/site/Site";
import { runTest, testClient, testRequest } from "../src/test";

function authSite(): Site {
	const site = new Site();
	site.addRoute("/login", {
		server: {
			post: async ({ request, session }) => {
				const form = await request.formData();
				if (form.get("password") !== "secret") return new Response(null, { status: 401 });
				await session.regenerate({ user: form.get("email") });
				return new Response(null, { status: 303, headers: { Location: "/account" } });
			},
		},
	});
	site.addRoute("/logout", {
		server: {
			post: async ({ session }) => {
				await session.destroy();
				return new Response(null, { status: 204 });
			},
		},
	});
	site.addRoute("/account", {
		server: {
			get: async ({ session }) => {
				const data = await session.get();
				return data ? ok({ user: data.user }) : new Response(null, { status: 401 });
			},
		},
	});
	return site;
}

test("testRequest builds JSON, form and cookie requests", async () => {
	const json = testRequest("/api", { json: { a: 1 } });
	expect(json.method).toBe("POST");
	expect(json.headers.get("Content-Type")).toBe("application/json");
	expect(await json.json()).toEqual({ a: 1 });

	const form = testRequest("/login", { form: { email: "ann", tags: ["a", "b"] } });
	const data = await form.formData();
	expect(data.get("email")).toBe("ann");
	expect(data.getAll("tags")).toEqual(["a", "b"]);

	const get = testRequest("page", { cookies: { a: "1", b: "2" } });
	expect(get.method).toBe("GET");
	expect(new URL(get.url).pathname).toBe("/page");
	expect(get.headers.get("Cookie")).toBe("a=1; b=2");
});

test("a test client keeps its session between requests", async () => {
	const client = testClient(authSite());

	expect((await client.get("/account")).status).toBe(401);
	expect((await client.post("/login", { form: { email: "ann", password: "no" } })).status).toBe(
		401,
	);

	const login = await client.post("/login", { form: { email: "ann", password: "secret" } });
	expect(login.status).toBe(303);
	expect(login.headers.get("Location")).toBe("/account");
	expect(client.cookies.get("torpor-session")).toBeDefined();

	const account = await client.get("/account");
	expect(account.status).toBe(200);
	expect(await account.json()).toEqual({ user: "ann" });

	// Destroying the session expires its cookie
	await client.post("/logout");
	expect(client.cookies.get("torpor-session")).toBeUndefined();
	expect((await client.get("/account")).status).toBe(401);
});

test("test clients don't share cookies", async () => {
	const site = authSite();
	const ann = testClient(site);
	await ann.post("/login", { form: { email: "ann", password: "secret" } });
	const other = testClient(site);
	expect((await other.get("/account")).status).toBe(401);
	expect((await ann.get("/account")).status).toBe(200);
});

test("tests get an in-memory database", async () => {
	const site = new Site();
	site.addRoute("/api/notes", {
		server: {
			post: async ({ request }) => {
				const { text } = await request.json();
				await db.sql`create table if not exists notes (text text)`;
				await db.sql`insert into notes (text) values (${text})`;
				return ok(await db.sql`select text from notes`);
			},
		},
	});
	const client = testClient(site);
	await client.post("/api/notes", { json: { text: "one" } });
	const response = await client.post("/api/notes", { json: { text: "two" } });
	expect(await response.json()).toEqual([{ text: "one" }, { text: "two" }]);
});

test("env values can be set for a test", async () => {
	const site = new Site();
	site.addRoute("/api/key", {
		server: { get: () => ok({ key: (env() as Record<string, unknown>).API_KEY ?? null }) },
	});
	const set = await runTest(site, "/api/key", { env: { API_KEY: "abc" } });
	expect(await set.json()).toEqual({ key: "abc" });
	const client = testClient(site, { env: { API_KEY: "xyz" } });
	expect(await (await client.get("/api/key")).json()).toEqual({ key: "xyz" });
	expect(await (await client.get("/api/key", { env: { API_KEY: "own" } })).json()).toEqual({
		key: "own",
	});
});
