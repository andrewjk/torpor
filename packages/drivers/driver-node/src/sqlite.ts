import { compileSql, type DbDriver } from "@torpor/build/services";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

export interface SqliteOptions {
	/**
	 * The database file, relative to the working directory, or `:memory:` for
	 * a database that only lasts while the process runs (e.g. in tests).
	 * Defaults to `data.db`
	 */
	file?: string;
}

/**
 * A SQLite database, through Node's built-in `node:sqlite` (Node 22.5 and
 * later). The file is opened (and created) when it's first used.
 * `db.client()` is the `DatabaseSync`.
 */
export default function sqlite(options: SqliteOptions = {}): DbDriver<DatabaseSync> {
	const file = options.file ?? "data.db";
	let database: DatabaseSync | undefined;
	// Statements run one at a time on the one connection, so a transaction
	// holds the others back until it's done
	let queue: Promise<unknown> = Promise.resolve();

	async function open(): Promise<DatabaseSync> {
		if (!database) {
			const { DatabaseSync } = await import("node:sqlite");
			if (file !== ":memory:") {
				mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
			}
			database = new DatabaseSync(file);
		}
		return database;
	}

	function run(database: DatabaseSync, query: Parameters<DbDriver["query"]>[0]) {
		const { text, params } = compileSql(query, "?");
		const statement = database.prepare(text);
		return statement.all(...(params.map(toSqlite) as any[])) as Record<string, unknown>[];
	}

	const driver: DbDriver<DatabaseSync> = {
		async query(query) {
			await queue;
			return run(await open(), query);
		},
		async transaction(fn) {
			const database = await open();
			const previous = queue;
			let release!: () => void;
			queue = new Promise<void>((resolve) => (release = resolve));
			await previous;
			const tx: DbDriver<DatabaseSync> = {
				async query(query) {
					return run(database, query);
				},
				client: () => database,
			};
			try {
				database.exec("BEGIN");
				const result = await fn(tx);
				database.exec("COMMIT");
				return result;
			} catch (error) {
				database.exec("ROLLBACK");
				throw error;
			} finally {
				release();
			}
		},
		client() {
			if (!database) {
				throw new Error(
					"The SQLite database hasn't been opened yet: run a query with db.sql first.",
				);
			}
			return database;
		},
	};
	return driver;
}

/** Turns a parameter into a value SQLite can bind. */
function toSqlite(value: unknown): unknown {
	if (value === undefined) return null;
	if (typeof value === "boolean") return value ? 1 : 0;
	if (value instanceof Date) return value.toISOString();
	if (value !== null && typeof value === "object" && !ArrayBuffer.isView(value)) {
		return JSON.stringify(value);
	}
	return value;
}
