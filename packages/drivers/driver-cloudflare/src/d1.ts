import { compileSql, type DbDriver } from "@torpor/build/services";
import binding from "./binding";
import type { D1Database } from "./types";

export interface D1Options {
	/** The D1 database binding's name in wrangler.toml. Defaults to `DB` */
	binding?: string;
}

/**
 * A D1 database, through its binding. `db.client()` is the `D1Database`, for
 * an ORM (e.g. `drizzle(db.client())` from `drizzle-orm/d1`). D1 can't run
 * interactive transactions, so `db.transaction` isn't available; use the
 * client's `batch` instead.
 */
export default function d1(options: D1Options = {}): DbDriver<D1Database> {
	const name = options.binding ?? "DB";
	const database = () =>
		binding<D1Database>(
			name,
			"D1",
			`[[d1_databases]] binding = "${name}" database_name = "my-db" database_id = "..."`,
		);
	return {
		async query(query) {
			const { text, params } = compileSql(query, "?");
			const statement = database().prepare(text);
			const bound = params.length ? statement.bind(...params.map(toD1)) : statement;
			return (await bound.all()).results;
		},
		client: database,
	};
}

/** Turns a parameter into a value D1 can bind. */
function toD1(value: unknown): unknown {
	if (value === undefined) return null;
	if (typeof value === "boolean") return value ? 1 : 0;
	if (value instanceof Date) return value.toISOString();
	if (value !== null && typeof value === "object" && !ArrayBuffer.isView(value)) {
		return JSON.stringify(value);
	}
	return value;
}
