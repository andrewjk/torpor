import { sql } from "@torpor/build/services";
import { expect, test, vi } from "vite-plus/test";
import postgres, { driverOf } from "../src";

/** A stand-in for the postgres client's `sql`, recording its calls. */
function fakeClient() {
	const calls: { text: string; params: unknown[] }[] = [];
	const client: any = {
		unsafe: async (text: string, params: unknown[]) => {
			calls.push({ text, params });
			return [{ id: 1 }];
		},
		begin: async (fn: (tx: unknown) => Promise<unknown>) => {
			calls.push({ text: "BEGIN", params: [] });
			const result = await fn(client);
			calls.push({ text: "COMMIT", params: [] });
			return result;
		},
	};
	return { client, calls };
}

test("queries use numbered parameters", async () => {
	const { client, calls } = fakeClient();
	const db = driverOf(() => client);
	expect(await db.query(sql`select * from t where a = ${1} and b = ${"x"}`)).toEqual([{ id: 1 }]);
	expect(calls).toEqual([{ text: "select * from t where a = $1 and b = $2", params: [1, "x"] }]);
	expect(db.client()).toBe(client);
});

test("transactions run on the client's transaction", async () => {
	const { client, calls } = fakeClient();
	const result = await driverOf(() => client).transaction!(async (tx) => {
		await tx.query(sql`update t set n = ${2}`);
		return "done";
	});
	expect(result).toBe("done");
	expect(calls.map((call) => call.text)).toEqual(["BEGIN", "update t set n = $1", "COMMIT"]);
});

test("needs a connection url, but only when it's first used", async () => {
	vi.stubEnv("DATABASE_URL", "");
	const db = postgres();
	await expect(db.query(sql`select 1`)).rejects.toThrow("DATABASE_URL");
	vi.unstubAllEnvs();
});
