// The parts of the Cloudflare runtime's binding types that the drivers use,
// so they don't need @cloudflare/workers-types. They're compatible with the
// full types, which an app can reference for `db.client()` etc.

export interface R2ObjectBody {
	key: string;
	size: number;
	etag: string;
	httpEtag: string;
	uploaded: Date;
	httpMetadata?: { contentType?: string };
	body: ReadableStream<Uint8Array>;
	arrayBuffer(): Promise<ArrayBuffer>;
	text(): Promise<string>;
}

export interface R2Bucket {
	get(key: string): Promise<R2ObjectBody | null>;
	put(
		key: string,
		value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob | null,
		options?: { httpMetadata?: { contentType?: string } },
	): Promise<unknown>;
	delete(key: string): Promise<void>;
	list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<{
		objects: { key: string; size: number; uploaded: Date }[];
		truncated: boolean;
		cursor?: string;
	}>;
}

export interface KVNamespace {
	get(key: string, type: "json"): Promise<unknown>;
	put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
	delete(key: string): Promise<void>;
}

export interface D1PreparedStatement {
	bind(...values: unknown[]): D1PreparedStatement;
	all(): Promise<{ results: Record<string, unknown>[] }>;
}

export interface D1Database {
	prepare(query: string): D1PreparedStatement;
}

export type EmailAddress = string | { email: string; name: string };

export interface SendEmail {
	send(message: {
		from: EmailAddress;
		to?: EmailAddress | EmailAddress[];
		cc?: EmailAddress | EmailAddress[];
		bcc?: EmailAddress | EmailAddress[];
		replyTo?: EmailAddress;
		subject: string;
		text?: string;
		html?: string;
		headers?: Record<string, string>;
	}): Promise<{ messageId: string }>;
}

export interface Queue {
	send(body: unknown, options?: { delaySeconds?: number; contentType?: string }): Promise<void>;
}
