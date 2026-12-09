/**
 * The interfaces that drivers implement, for each service a site can use:
 * file storage, key-value storage, mail and a SQL database. Drivers come
 * from `@torpor/driver-*` packages (or the deploy adapter's defaults), and
 * are set in site.config.ts, e.g. `site.storage = s3({ ... })`.
 */

/** Values that can be stored as a file. */
export type StorageValue =
	| string
	| ArrayBuffer
	| ArrayBufferView
	| Blob
	| ReadableStream<Uint8Array>;

/** A stored file, as read from storage. */
export interface StoredFile {
	/** The file's key */
	key: string;
	/** Its size in bytes */
	size: number;
	/** Its content type, if it was stored with one */
	contentType?: string;
	/** An entity tag for the stored version, if the driver has one */
	etag?: string;
	/** When it was stored, if the driver knows */
	uploaded?: Date;
	/** Its contents, as a stream (which can be read once) */
	body: ReadableStream<Uint8Array>;
	/** Reads its contents as bytes */
	arrayBuffer(): Promise<ArrayBuffer>;
	/** Reads its contents as text */
	text(): Promise<string>;
}

/** Options for storing a file. */
export interface StoragePutOptions {
	/** The file's content type, e.g. `image/png` */
	contentType?: string;
}

/** Options for listing stored files. */
export interface StorageListOptions {
	/** Only list keys that start with this */
	prefix?: string;
	/** The most keys to return */
	limit?: number;
	/** Where to carry on from, from the last list's `cursor` */
	cursor?: string;
}

/** A page of stored files' keys. */
export interface StorageList {
	files: { key: string; size: number; uploaded?: Date }[];
	/** Pass this to the next `list` to get the next page; undefined on the last page */
	cursor?: string;
}

/** A driver for file storage (e.g. the filesystem, S3 or R2). */
export interface StorageDriver {
	get(key: string): Promise<StoredFile | undefined>;
	put(key: string, value: StorageValue, options?: StoragePutOptions): Promise<void>;
	delete(key: string): Promise<void>;
	list(options?: StorageListOptions): Promise<StorageList>;
	/**
	 * A url that gives access to the file for a while without the app (e.g. a
	 * presigned S3 url). Drivers that can't make one leave this out.
	 */
	signedUrl?(
		key: string,
		options?: { expiresIn?: number; method?: "GET" | "PUT" },
	): Promise<string>;
}

/** Options for setting a key-value entry. */
export interface KvSetOptions {
	/** How long to keep the entry, in seconds */
	ttl?: number;
}

/**
 * A driver for key-value storage (e.g. memory, Redis or Workers KV). Values
 * are stored as JSON.
 */
export interface KvDriver {
	get(key: string): Promise<unknown>;
	set(key: string, value: unknown, options?: KvSetOptions): Promise<void>;
	delete(key: string): Promise<void>;
}

/** A mail address: `ann@example.com`, or `Ann <ann@example.com>`. */
export type MailAddress = string;

/** A message, as a mail driver sends it. */
export interface MailMessage {
	/** The sender; drivers fall back to their own `from` option */
	from?: MailAddress;
	to: MailAddress | MailAddress[];
	cc?: MailAddress | MailAddress[];
	bcc?: MailAddress | MailAddress[];
	replyTo?: MailAddress;
	subject: string;
	/** The plain text body */
	text?: string;
	/** The HTML body */
	html?: string;
	/** Extra headers */
	headers?: Record<string, string>;
}

/** A driver for sending mail (e.g. Resend, or Cloudflare's email service). */
export interface MailDriver {
	send(message: MailMessage): Promise<{ id?: string }>;
}

/**
 * A SQL query from the `sql` template tag: the literal parts, and the values
 * between them (which are bound as parameters, never put in the text).
 */
export interface SqlQuery {
	strings: readonly string[];
	values: readonly unknown[];
}

/** A driver for a SQL database (e.g. SQLite, D1 or Postgres). */
export interface DbDriver<Client = unknown> {
	/** Runs a query and returns its rows (empty for statements without any) */
	query(query: SqlQuery): Promise<Record<string, unknown>[]>;
	/**
	 * Runs `fn` in a transaction, which is committed when it resolves and
	 * rolled back when it throws. Drivers that can't (e.g. D1) leave this out.
	 */
	transaction?<T>(fn: (tx: DbDriver<Client>) => Promise<T>): Promise<T>;
	/** The underlying connection (e.g. for an ORM), for the current request */
	client(): Client;
}

// ---------------------------------------------------------------------------
// Queues
// ---------------------------------------------------------------------------

export interface QueueSendOptions {
	/** Seconds to wait before the message is delivered */
	delay?: number;
}

/** Sends messages to queues, whose consumers are added with `site.addQueue`. */
export interface QueueDriver {
	/** Sends a message (a structured-cloneable value) to the named queue */
	send(queue: string, body: unknown, options?: QueueSendOptions): Promise<void>;
}

/** The drivers a site uses, by service. */
export interface Drivers {
	storage?: StorageDriver;
	kv?: KvDriver;
	mail?: MailDriver;
	db?: DbDriver<any>;
	queue?: QueueDriver;
}
