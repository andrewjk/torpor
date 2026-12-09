import env from "@torpor/build/env";
import { compileSql, type DbDriver } from "@torpor/build/services";
import postgresJs, { type Sql } from "postgres";

export interface PostgresOptions {
	/**
	 * The connection url, e.g. `postgres://user:password@host:5432/db`.
	 * Defaults to `DATABASE_URL` from the environment, read when the database
	 * is first used. On Cloudflare, use a Hyperdrive binding's
	 * `connectionString`
	 */
	url?: string;
	/** More options for the `postgres` client (pool size, ssl...) */
	options?: postgresJs.Options<{}>;
}

/**
 * A Postgres database (RDS, Supabase, Neon, or your own), through the
 * [`postgres`](https://github.com/porsager/postgres) client. Its connection
 * pool is made once, when it's first used. `db.client()` is the client's
 * `sql` function, for an ORM (e.g. `drizzle(db.client())` from
 * `drizzle-orm/postgres-js`).
 */
export default function postgres(options: PostgresOptions = {}): DbDriver<Sql> {
	let client: Sql | undefined;

	function connect(): Sql {
		if (!client) {
			const url = options.url ?? readEnv().DATABASE_URL;
			if (!url) {
				throw new Error(
					"The postgres driver needs a connection url: pass `url`, or set DATABASE_URL in the environment.",
				);
			}
			client = postgresJs(url, options.options);
		}
		return client;
	}

	return driverOf(connect);
}

/** A driver over a client (or a transaction's). */
export function driverOf(connect: () => Sql): DbDriver<Sql> {
	return {
		async query(query) {
			const { text, params } = compileSql(query, "$n");
			return [...(await connect().unsafe(text, params as any[]))] as Record<string, unknown>[];
		},
		async transaction(fn) {
			return (await connect().begin((tx) => fn(driverOf(() => tx as unknown as Sql)))) as any;
		},
		client: connect,
	};
}

function readEnv(): Record<string, string | undefined> {
	try {
		return env() as unknown as Record<string, string | undefined>;
	} catch {
		return typeof process !== "undefined" ? process.env : {};
	}
}

export { postgres };
