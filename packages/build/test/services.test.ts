import { afterEach, expect, test, vi } from "vite-plus/test";
import {
	compileSql,
	db,
	type DbDriver,
	fakeMail,
	kv,
	mail,
	memoryKv,
	memoryStorage,
	setDefaultDrivers,
	setDrivers,
	sql,
	storage,
} from "../src/services";
import { runTest } from "../src/test";
import { ok } from "../src/response";
import Site from "../src/site/Site";

afterEach(() => {
	setDrivers({});
	setDefaultDrivers({});
});

test("sql binds values as parameters, never in the text", () => {
	const name = "x'; drop table posts; --";
	const query = sql`select * from posts where name = ${name} and id = ${3}`;
	expect(compileSql(query, "?")).toEqual({
		text: "select * from posts where name = ? and id = ?",
		params: [name, 3],
	});
	expect(compileSql(query, "$n").text).toBe("select * from posts where name = $1 and id = $2");
});

test("a service without a driver says how to set one", async () => {
	await expect(storage.get("a")).rejects.toThrow("site.storage");
	await expect(db.sql`select 1`).rejects.toThrow("There is no db driver");
});

test("the site's drivers win over the adapter's defaults", async () => {
	const defaults = memoryKv();
	const own = memoryKv();
	setDefaultDrivers({ kv: defaults });
	await kv.set("a", 1);
	expect(await defaults.get("a")).toBe(1);

	setDrivers({ kv: own });
	await kv.set("a", 2);
	expect(await own.get("a")).toBe(2);
	expect(await defaults.get("a")).toBe(1);
});

test("memory storage stores, lists in pages and deletes files", async () => {
	setDrivers({ storage: memoryStorage() });
	await storage.put("a/1.txt", "one", { contentType: "text/plain" });
	await storage.put("a/2.txt", new TextEncoder().encode("two"));
	await storage.put("b/3.txt", new Blob(["three"]));

	const file = await storage.get("a/1.txt");
	expect(await file?.text()).toBe("one");
	expect(file?.contentType).toBe("text/plain");
	expect(file?.size).toBe(3);
	expect(await (await storage.get("b/3.txt"))?.text()).toBe("three");

	const first = await storage.list({ prefix: "a/", limit: 1 });
	expect(first.files.map((f) => f.key)).toEqual(["a/1.txt"]);
	const second = await storage.list({ prefix: "a/", limit: 1, cursor: first.cursor });
	expect(second.files.map((f) => f.key)).toEqual(["a/2.txt"]);
	expect(second.cursor).toBeUndefined();

	await storage.delete("a/1.txt");
	expect(await storage.get("a/1.txt")).toBeUndefined();
});

test("storage.response serves a file with its headers, or a 404", async () => {
	setDrivers({ storage: memoryStorage() });
	await storage.put("logo.svg", "<svg/>", { contentType: "image/svg+xml" });

	const res = await storage.response("logo.svg", { headers: { "Cache-Control": "max-age=60" } });
	expect(res.status).toBe(200);
	expect(res.headers.get("Content-Type")).toBe("image/svg+xml");
	expect(res.headers.get("Content-Length")).toBe("6");
	expect(res.headers.get("Cache-Control")).toBe("max-age=60");
	expect(await res.text()).toBe("<svg/>");

	expect((await storage.response("missing.svg")).status).toBe(404);
});

test("storage.response doesn't let browsers guess a file's type", async () => {
	setDrivers({ storage: memoryStorage() });
	await storage.put("upload", "<script>alert(1)</script>");
	await storage.put("page.html", "<p>hi</p>", { contentType: "text/html" });

	const untyped = await storage.response("upload");
	expect(untyped.headers.get("Content-Type")).toBe("application/octet-stream");
	expect(untyped.headers.get("X-Content-Type-Options")).toBe("nosniff");

	const typed = await storage.response("page.html");
	expect(typed.headers.get("Content-Type")).toBe("text/html");
	expect(typed.headers.get("X-Content-Type-Options")).toBe("nosniff");
});

test("memoryKv clears out expired entries that are never read again", async () => {
	vi.useFakeTimers();
	const deleted = vi.spyOn(Map.prototype, "delete");
	try {
		const store = memoryKv();
		await store.set("gone-1", 1, { ttl: 10 });
		await store.set("gone-2", 2, { ttl: 20 });
		await store.set("kept", 3, { ttl: 600 });
		await store.set("forever", 4);
		vi.advanceTimersByTime(60_000);
		deleted.mockClear();
		await store.set("new", 5);
		expect(deleted.mock.calls.map(([key]) => key)).toEqual(["gone-1", "gone-2"]);
		expect(await store.get("kept")).toBe(3);
		expect(await store.get("forever")).toBe(4);
	} finally {
		deleted.mockRestore();
		vi.useRealTimers();
	}
});

test("storage.signedUrl fails clearly when the driver can't make one", async () => {
	setDrivers({ storage: memoryStorage() });
	await expect(storage.signedUrl("a")).rejects.toThrow("can't make signed urls");
});

test("memory kv stores JSON, and expires entries", async () => {
	setDrivers({ kv: memoryKv() });
	await kv.set("user", { name: "Ann", tags: ["a"] });
	expect(await kv.get("user")).toEqual({ name: "Ann", tags: ["a"] });

	await kv.set("short", 1, { ttl: -1 });
	expect(await kv.get("short")).toBeUndefined();

	await kv.delete("user");
	expect(await kv.get("user")).toBeUndefined();
});

test("mail renders a component as the HTML body", async () => {
	const fake = fakeMail({ from: "site@example.com" });
	setDrivers({ mail: fake });
	const Welcome = async (props: { name: string }) => ({
		head: "<title>Hi</title>",
		body: `<p>Welcome, ${props.name}</p>`,
	});

	const result = await mail.send({
		to: "ann@example.com",
		subject: "Welcome",
		component: Welcome,
		props: { name: "Ann" },
	});

	expect(result.id).toBe("fake-1");
	expect(fake.sent).toHaveLength(1);
	expect(fake.sent[0].from).toBe("site@example.com");
	expect(fake.sent[0].html).toContain('<head><meta charset="utf-8"><title>Hi</title></head>');
	expect(fake.sent[0].html).toContain("<p>Welcome, Ann</p>");
});

test("mail needs a body", async () => {
	setDrivers({ mail: fakeMail() });
	await expect(mail.send({ to: "a@x.io", subject: "Empty" } as any)).rejects.toThrow(
		"needs a body",
	);
});

test("db runs queries and transactions through the driver", async () => {
	const queries: string[] = [];
	const driver: DbDriver<string> = {
		async query(query) {
			queries.push(compileSql(query, "?").text);
			return [{ id: 1 }];
		},
		async transaction(fn) {
			queries.push("BEGIN");
			const result = await fn(driver);
			queries.push("COMMIT");
			return result;
		},
		client: () => "the client",
	};
	setDrivers({ db: driver });

	expect(await db.sql<{ id: number }>`select id from t where id = ${1}`).toEqual([{ id: 1 }]);
	const count = await db.transaction(async (tx) => {
		await tx.sql`update t set n = ${2}`;
		return (await tx.query(sql`select 1`)).length;
	});
	expect(count).toBe(1);
	expect(db.client<string>()).toBe("the client");
	expect(queries).toEqual([
		"select id from t where id = ?",
		"BEGIN",
		"update t set n = ?",
		"select 1",
		"COMMIT",
	]);
});

test("db.transaction fails clearly when the driver can't run one", async () => {
	setDrivers({ db: { query: async () => [], client: () => undefined } });
	await expect(db.transaction(async () => 1)).rejects.toThrow("doesn't support transactions");
});

test("runTest uses the site's drivers, with in-memory ones for the rest", async () => {
	const site = new Site();
	const sent = fakeMail();
	site.mail = sent;
	site.addRoute("/signup", {
		server: {
			post: async () => {
				await storage.put("avatar.png", "png");
				await kv.set("signups", 1);
				await mail.send({ to: "ann@example.com", subject: "Welcome", text: "Hi" });
				return ok({
					stored: !!(await storage.get("avatar.png")),
					signups: await kv.get("signups"),
				});
			},
		},
	});

	const { ServerEvent } = await import("../src/server");
	const res = await runTest(
		site,
		"/signup",
		new ServerEvent(new Request("http://localhost/signup", { method: "POST" })),
	);
	expect(await res.json()).toEqual({ stored: true, signups: 1 });
	expect(sent.sent.map((m) => m.subject)).toEqual(["Welcome"]);
});
