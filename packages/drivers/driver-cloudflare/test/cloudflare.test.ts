import { sql } from "@torpor/build/services";
import { afterEach, expect, test } from "vite-plus/test";
import { cloudflareEmail, cloudflareKv, cloudflareQueue, d1, queueBinding, r2 } from "../src";

/** Sets the request's environment, as the Cloudflare worker does. */
function withEnv(env: Record<string, unknown>) {
	(globalThis as any).adapter = { env };
}

afterEach(() => {
	delete (globalThis as any).adapter;
});

test("r2 reads and writes through the bucket binding", async () => {
	const puts: unknown[] = [];
	withEnv({
		BUCKET: {
			get: async (key: string) =>
				key === "a.txt"
					? {
							key,
							size: 2,
							etag: "e",
							httpEtag: '"e"',
							uploaded: new Date(0),
							httpMetadata: { contentType: "text/plain" },
							body: new Response("hi").body,
							arrayBuffer: async () => new TextEncoder().encode("hi").buffer,
							text: async () => "hi",
						}
					: null,
			put: async (...args: unknown[]) => puts.push(args),
			delete: async () => {},
			list: async () => ({
				objects: [{ key: "a.txt", size: 2, uploaded: new Date(0) }],
				truncated: true,
				cursor: "next",
			}),
		},
	});
	const storage = r2();
	const file = await storage.get("a.txt");
	expect(await file?.text()).toBe("hi");
	expect(file?.contentType).toBe("text/plain");
	expect(file?.etag).toBe('"e"');
	expect(await storage.get("missing")).toBeUndefined();
	await storage.put("b.txt", "x", { contentType: "text/plain" });
	expect(puts).toEqual([["b.txt", "x", { httpMetadata: { contentType: "text/plain" } }]]);
	expect(await storage.list()).toEqual({
		files: [{ key: "a.txt", size: 2, uploaded: new Date(0) }],
		cursor: "next",
	});
});

test("a missing binding says how to add it", async () => {
	withEnv({});
	await expect(r2({ binding: "FILES" }).get("a")).rejects.toThrow('no "FILES" binding');
	await expect(d1().query(sql`select 1`)).rejects.toThrow("[[d1_databases]]");
});

test("cloudflareKv stores JSON with at least KV's shortest ttl", async () => {
	const store = new Map<string, { value: string; options?: unknown }>();
	withEnv({
		KV: {
			get: async (key: string) => (store.has(key) ? JSON.parse(store.get(key)!.value) : null),
			put: async (key: string, value: string, options?: unknown) =>
				store.set(key, { value, options }),
			delete: async (key: string) => store.delete(key),
		},
	});
	const kv = cloudflareKv();
	await kv.set("a", { n: 1 }, { ttl: 5 });
	expect(store.get("a")?.options).toEqual({ expirationTtl: 60 });
	expect(await kv.get("a")).toEqual({ n: 1 });
	expect(await kv.get("b")).toBeUndefined();
	await kv.delete("a");
	expect(await kv.get("a")).toBeUndefined();
});

test("d1 binds parameters and returns the results", async () => {
	const calls: unknown[] = [];
	withEnv({
		DB: {
			prepare: (text: string) => ({
				bind: (...values: unknown[]) => {
					calls.push({ text, values });
					return { all: async () => ({ results: [{ id: 1 }] }) };
				},
				all: async () => ({ results: [] }),
			}),
		},
	});
	const db = d1();
	expect(await db.query(sql`select * from t where a = ${true} and b = ${undefined}`)).toEqual([
		{ id: 1 },
	]);
	expect(calls).toEqual([{ text: "select * from t where a = ? and b = ?", values: [1, null] }]);
	expect(await db.query(sql`select 1`)).toEqual([]);
	expect("transaction" in db).toBe(false);
});

test("cloudflareEmail sends through the binding, splitting display names", async () => {
	const sent: any[] = [];
	withEnv({
		EMAIL: { send: async (message: unknown) => (sent.push(message), { messageId: "m1" }) },
	});
	const mail = cloudflareEmail({ from: "Site <site@example.com>" });
	const result = await mail.send({
		to: ["ann@example.com", '"Bo B" <bo@example.com>'],
		replyTo: "help@example.com",
		subject: "Hi",
		html: "<p>Hi</p>",
	});
	expect(result).toEqual({ id: "m1" });
	expect(sent[0]).toMatchObject({
		from: { name: "Site", email: "site@example.com" },
		to: ["ann@example.com", { name: "Bo B", email: "bo@example.com" }],
		replyTo: "help@example.com",
		subject: "Hi",
		html: "<p>Hi</p>",
	});
	await expect(cloudflareEmail().send({ to: "a@x.io", subject: "s", text: "t" })).rejects.toThrow(
		"no sender",
	);
});

test("cloudflareQueue sends through each queue's producer binding", async () => {
	const sent: unknown[] = [];
	const producer = (name: string) => ({
		send: async (body: unknown, options: unknown) => void sent.push({ name, body, options }),
	});
	withEnv({ QUEUE_SIGN_UPS: producer("default"), JOBS: producer("custom") });
	await cloudflareQueue().send("sign-ups", { id: 1 }, { delay: 30 });
	await cloudflareQueue({ bindings: { work: "JOBS" } }).send("work", "x");
	expect(sent).toEqual([
		{ name: "default", body: { id: 1 }, options: { delaySeconds: 30 } },
		{ name: "custom", body: "x", options: { delaySeconds: undefined } },
	]);
	expect(queueBinding("sign-ups")).toBe("QUEUE_SIGN_UPS");
	await expect(cloudflareQueue().send("other", 1)).rejects.toThrow('"QUEUE_OTHER" binding');
});
