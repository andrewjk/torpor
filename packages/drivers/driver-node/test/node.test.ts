import { compileSql, sql } from "@torpor/build/services";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, expect, test } from "vite-plus/test";
import { fsStorage, sqlite } from "../src";

const dir = mkdtempSync(path.join(os.tmpdir(), "torpor-driver-node-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("fsStorage stores files in folders, with their content types", async () => {
	const storage = fsStorage({ dir: path.join(dir, "files") });
	await storage.put("a/b/one.txt", "one", { contentType: "text/plain" });
	await storage.put("two.bin", new Uint8Array([1, 2, 3]));

	const one = await storage.get("a/b/one.txt");
	expect(await one?.text()).toBe("one");
	expect(one?.contentType).toBe("text/plain");
	expect(one?.etag).toBeTruthy();
	const two = await storage.get("two.bin");
	expect([...new Uint8Array(await two!.arrayBuffer())]).toEqual([1, 2, 3]);
	expect(two?.contentType).toBeUndefined();

	const all = await storage.list();
	expect(all.files.map((f) => f.key)).toEqual(["a/b/one.txt", "two.bin"]);
	expect((await storage.list({ prefix: "a/" })).files.map((f) => f.key)).toEqual(["a/b/one.txt"]);
	const page = await storage.list({ limit: 1 });
	expect(page.files).toHaveLength(1);
	expect(page.cursor).toBe("1");

	await storage.delete("a/b/one.txt");
	expect(await storage.get("a/b/one.txt")).toBeUndefined();
	expect(readdirSync(path.join(dir, "files", "a", "b"))).toEqual([]);
});

test("fsStorage rejects keys that leave its folder", async () => {
	const storage = fsStorage({ dir: path.join(dir, "jail") });
	await expect(storage.put("../escape.txt", "x")).rejects.toThrow("Invalid storage key");
	await expect(storage.get("/etc/passwd")).rejects.toThrow("Invalid storage key");
	await expect(storage.put("a.meta.json", "x")).rejects.toThrow("Invalid storage key");
});

test("fsStorage rejects a file's metadata in any case", async () => {
	// (On a file system that ignores case, it would change the file's type)
	const storage = fsStorage({ dir: path.join(dir, "meta") });
	await storage.put("pic.png", "png", { contentType: "image/png" });
	await expect(storage.put("pic.png.META.JSON", '{"contentType":"text/html"}')).rejects.toThrow(
		"Invalid storage key",
	);
	await expect(storage.put("pic.png.meta.json. ", "x")).rejects.toThrow("Invalid storage key");
	expect((await storage.get("pic.png"))?.contentType).toBe("image/png");
});

test("fsStorage lists nothing before anything is stored", async () => {
	expect((await fsStorage({ dir: path.join(dir, "empty") }).list()).files).toEqual([]);
});

test("sqlite runs queries with bound parameters", async () => {
	const db = sqlite({ file: ":memory:" });
	await db.query(sql`create table posts (id integer primary key, title text, draft integer)`);
	await db.query(sql`insert into posts (title, draft) values (${"It's here"}, ${true})`);
	const rows = await db.query(sql`select * from posts where title = ${"It's here"}`);
	expect(rows).toEqual([{ id: 1, title: "It's here", draft: 1 }]);
	expect(db.client().prepare("select count(*) as n from posts").get()).toEqual({ n: 1 });
});

test("sqlite rolls a failed transaction back", async () => {
	const db = sqlite({ file: ":memory:" });
	await db.query(sql`create table t (n integer)`);
	await expect(
		db.transaction!(async (tx) => {
			await tx.query(sql`insert into t (n) values (${1})`);
			throw new Error("nope");
		}),
	).rejects.toThrow("nope");
	expect(await db.query(sql`select * from t`)).toEqual([]);

	await db.transaction!(async (tx) => {
		await tx.query(sql`insert into t (n) values (${2})`);
	});
	expect(await db.query(sql`select n from t`)).toEqual([{ n: 2 }]);
});

test("sqlite keeps other queries out of a transaction", async () => {
	const db = sqlite({ file: ":memory:" });
	await db.query(sql`create table t (v text)`);
	let finishFirst!: () => void;
	const first = db.transaction!(async (tx) => {
		await tx.query(sql`insert into t (v) values (${"first"})`);
		await new Promise<void>((resolve) => (finishFirst = resolve));
	});
	await new Promise((resolve) => setTimeout(resolve, 5));
	// Both wait for the first transaction: the query mustn't then run inside
	// the second one, and be rolled back with it
	const query = db.query(sql`insert into t (v) values (${"query"})`);
	const second = db.transaction!(async (tx) => {
		await tx.query(sql`insert into t (v) values (${"second"})`);
		await new Promise((resolve) => setTimeout(resolve, 5));
		throw new Error("nope");
	});
	finishFirst();
	await first;
	await query;
	await expect(second).rejects.toThrow("nope");
	expect(await db.query(sql`select v from t order by v`)).toEqual([{ v: "first" }, { v: "query" }]);
});

test("sqlite creates its file's folder when it's first used", async () => {
	const file = path.join(dir, "nested", "data.db");
	const db = sqlite({ file });
	expect(() => db.client()).toThrow("hasn't been opened");
	await db.query(sql`select 1 as one`);
	expect(readdirSync(path.dirname(file))).toContain("data.db");
	expect(compileSql(sql`x`, "?").text).toBe("x");
});
