import { driverFor } from "./services/registry";
import { compileSql, sql } from "./services/sql";
import sqlite from "./services/sqlite";
import type {
	DbDriver,
	KvSetOptions,
	MailMessage,
	QueueSendOptions,
	SqlQuery,
	StorageListOptions,
	StorageList,
	StoragePutOptions,
	StorageValue,
	StoredFile,
} from "./services/types";

/**
 * Services for server code: file storage, key-value storage, mail and a SQL
 * database. Each uses the driver set in site.config.ts (e.g.
 * `site.storage = s3({ ... })`), or the deploy adapter's default (e.g. the
 * filesystem on Node, R2 on Cloudflare).
 *
 * Server-only: client code can't import this module.
 */

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

/** File storage, from `site.storage` or the deploy adapter's default. */
export const storage = {
	/** Reads a file, or undefined when there isn't one with the key */
	async get(key: string): Promise<StoredFile | undefined> {
		return driverFor("storage").get(key);
	},
	/** Stores a file, replacing any with the same key */
	async put(key: string, value: StorageValue, options?: StoragePutOptions): Promise<void> {
		return driverFor("storage").put(key, value, options);
	},
	/** Deletes a file (and does nothing when there isn't one) */
	async delete(key: string): Promise<void> {
		return driverFor("storage").delete(key);
	},
	/** Lists stored files' keys, a page at a time */
	async list(options?: StorageListOptions): Promise<StorageList> {
		return driverFor("storage").list(options);
	},
	/**
	 * A url that gives access to a file for a while without the app (e.g. a
	 * presigned S3 url), when the driver can make one. `expiresIn` is in
	 * seconds.
	 */
	async signedUrl(
		key: string,
		options?: { expiresIn?: number; method?: "GET" | "PUT" },
	): Promise<string> {
		const driver = driverFor("storage");
		if (!driver.signedUrl) {
			throw new Error("The storage driver can't make signed urls.");
		}
		return driver.signedUrl(key, options);
	},
	/**
	 * A response serving a file, with its content type, length and etag, or
	 * a 404 when there isn't one. Return it from a `+server` endpoint.
	 *
	 * Browsers are told not to guess the type (`nosniff`), and a file stored
	 * without one is served as `application/octet-stream`. A file is still
	 * served as the type it was stored with, so check the types of files that
	 * users upload: HTML or SVG served from the site's origin can run scripts
	 * as the site (or serve them with `Content-Disposition: attachment`).
	 */
	async response(key: string, init: { headers?: HeadersInit } = {}): Promise<Response> {
		const file = await driverFor("storage").get(key);
		if (!file) return new Response("Not found", { status: 404 });
		const headers = new Headers(init.headers);
		if (!headers.has("Content-Type")) {
			headers.set("Content-Type", file.contentType || "application/octet-stream");
		}
		if (!headers.has("X-Content-Type-Options")) {
			headers.set("X-Content-Type-Options", "nosniff");
		}
		headers.set("Content-Length", String(file.size));
		if (file.etag) headers.set("ETag", file.etag);
		return new Response(file.body, { headers });
	},
};

// ---------------------------------------------------------------------------
// Key-value
// ---------------------------------------------------------------------------

/**
 * Key-value storage, from `site.kv` or the deploy adapter's default. Values
 * are stored as JSON.
 */
export const kv = {
	/** Reads a value, or undefined when there isn't one (or it's expired) */
	async get<T = unknown>(key: string): Promise<T | undefined> {
		return driverFor("kv").get(key) as Promise<T | undefined>;
	},
	/** Stores a value, for `ttl` seconds if given */
	async set(key: string, value: unknown, options?: KvSetOptions): Promise<void> {
		return driverFor("kv").set(key, value, options);
	},
	/** Deletes a value (and does nothing when there isn't one) */
	async delete(key: string): Promise<void> {
		return driverFor("kv").delete(key);
	},
};

// ---------------------------------------------------------------------------
// Mail
// ---------------------------------------------------------------------------

/** A server-rendered component, as `.torp` files compile for the server. */
type ServerComponent<Props> = (
	props: Props,
) => { body: string; head: string } | Promise<{ body: string; head: string }>;

/** A message to send: with a body, or a component that renders one. */
export type SendMessage = Omit<MailMessage, "html"> &
	(
		| { html?: string; component?: undefined; props?: undefined }
		| {
				html?: undefined;
				/** A `.torp` component to render as the HTML body (use inline styles) */
				component: ServerComponent<any>;
				/** The component's props */
				props?: Record<string, any>;
		  }
	);

/** Mail, from `site.mail` or the deploy adapter's default. */
export const mail = {
	/**
	 * Sends a message. Its HTML body can be a `.torp` component, rendered on
	 * the server:
	 *
	 * ```ts
	 * await mail.send({ to: user.email, subject: "Welcome", component: Welcome, props: { user } });
	 * ```
	 */
	async send(message: SendMessage): Promise<{ id?: string }> {
		const { component, props, ...rest } = message;
		let html = rest.html;
		if (component) {
			const { head, body } = await component(props ?? {});
			html = `<!DOCTYPE html><html><head><meta charset="utf-8">${head}</head><body>${body}</body></html>`;
		}
		if (html === undefined && rest.text === undefined) {
			throw new Error("A message needs a body: text, html or a component.");
		}
		return driverFor("mail").send({ ...rest, html });
	},
};

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

/** A SQL database, through a driver (or a transaction on one). */
export interface Db {
	/**
	 * Runs a query and returns its rows. Values in the template are bound as
	 * parameters, never put into the query's text:
	 *
	 * ```ts
	 * const posts = await db.sql<Post>`select * from posts where author = ${id}`;
	 * ```
	 */
	sql<Row = Record<string, unknown>>(
		strings: TemplateStringsArray,
		...values: unknown[]
	): Promise<Row[]>;
	/** Runs a query built with the `sql` tag, and returns its rows */
	query<Row = Record<string, unknown>>(query: SqlQuery): Promise<Row[]>;
	/**
	 * Runs `fn` in a transaction, committed when it resolves and rolled back
	 * when it throws. Use the `tx` it's given for the queries inside it.
	 */
	transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
	/**
	 * The underlying connection, e.g. to hand to an ORM like Drizzle or
	 * Kysely: a `node:sqlite` database, a D1 database, a Postgres client...
	 */
	client<Client = unknown>(): Client;
}

function dbOf(getDriver: () => DbDriver): Db {
	return {
		async sql(strings, ...values) {
			return getDriver().query(sql(strings, ...values)) as Promise<any[]>;
		},
		async query(query) {
			return getDriver().query(query) as Promise<any[]>;
		},
		async transaction(fn) {
			const driver = getDriver();
			if (!driver.transaction) {
				throw new Error("The database driver doesn't support transactions.");
			}
			return driver.transaction((tx) => fn(dbOf(() => tx)));
		},
		client() {
			return getDriver().client() as any;
		},
	};
}

/** A SQL database, from `site.db` or the deploy adapter's default. */
export const db: Db = dbOf(() => driverFor("db"));

// ---------------------------------------------------------------------------
// Queues
// ---------------------------------------------------------------------------

/** Queues, from `site.queue` or the deploy adapter's default. */
export const queue = {
	/**
	 * Sends a message to a queue, for its consumer (`site.addQueue`) to
	 * handle later, outside the request:
	 *
	 * ```ts
	 * await queue.send("emails", { userId: user.id });
	 * ```
	 */
	async send(name: string, body: unknown, options?: QueueSendOptions): Promise<void> {
		return driverFor("queue").send(name, body, options);
	},
};

export { compileSql, sql, sqlite };
export type { SqliteOptions } from "./services/sqlite";
export {
	fakeMail,
	fakeQueue,
	logMail,
	memoryKv,
	memoryQueue,
	memoryStorage,
} from "./services/memory";
export { storedFile, toBytes } from "./services/storedFile";
export type { FakeMailDriver, FakeQueueDriver } from "./services/memory";
export type { QueueHandler, QueueMessage, ScheduleEvent, ScheduleHandler } from "./services/jobs";
export type {
	DbDriver,
	Drivers,
	KvDriver,
	KvSetOptions,
	MailAddress,
	MailDriver,
	MailMessage,
	QueueDriver,
	QueueSendOptions,
	SqlQuery,
	StorageDriver,
	StorageList,
	StorageListOptions,
	StoragePutOptions,
	StorageValue,
	StoredFile,
} from "./services/types";
// For the server runtime and runTest; not for use in app code
export { setDefaultDrivers, setDrivers } from "./services/registry";
export { deliver, runSchedule, scheduleCrons, setJobs, startSchedules } from "./services/jobs";
