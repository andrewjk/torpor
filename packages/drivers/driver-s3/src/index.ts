import env from "@torpor/build/env";
import { type StorageDriver, storedFile, toBytes } from "@torpor/build/services";
import { AwsClient } from "aws4fetch";

export interface S3Options {
	/** The bucket's name */
	bucket: string;
	/** The bucket's region. Defaults to `AWS_REGION` from the environment, or `auto` with an `endpoint` */
	region?: string;
	/**
	 * The S3-compatible api's url, for stores other than AWS: e.g.
	 * `https://<account>.r2.cloudflarestorage.com` for R2, or MinIO's url
	 */
	endpoint?: string;
	/** Defaults to `AWS_ACCESS_KEY_ID` from the environment */
	accessKeyId?: string;
	/** Defaults to `AWS_SECRET_ACCESS_KEY` from the environment */
	secretAccessKey?: string;
	/** Defaults to `AWS_SESSION_TOKEN` from the environment, if set */
	sessionToken?: string;
	/**
	 * Whether the bucket goes in the url's path (`endpoint/bucket/key`) rather
	 * than its host (`bucket.endpoint/key`). Defaults to true with an
	 * `endpoint`, and false for AWS
	 */
	pathStyle?: boolean;
}

/**
 * File storage in an S3 bucket, or any S3-compatible store (R2, MinIO,
 * Backblaze B2...). Credentials default to the standard `AWS_*` environment
 * variables, read when the driver is first used.
 */
export default function s3(options: S3Options): StorageDriver {
	let client: AwsClient | undefined;
	let base: string | undefined;

	function setup(): { client: AwsClient; base: string } {
		if (!client || !base) {
			const vars = readEnv();
			const region = options.region ?? vars.AWS_REGION ?? (options.endpoint ? "auto" : undefined);
			const accessKeyId = options.accessKeyId ?? vars.AWS_ACCESS_KEY_ID;
			const secretAccessKey = options.secretAccessKey ?? vars.AWS_SECRET_ACCESS_KEY;
			if (!region || !accessKeyId || !secretAccessKey) {
				throw new Error(
					"The s3 driver needs a region and credentials: pass them as options, or set " +
						"AWS_REGION, AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in the environment.",
				);
			}
			client = new AwsClient({
				accessKeyId,
				secretAccessKey,
				sessionToken: options.sessionToken ?? vars.AWS_SESSION_TOKEN,
				region,
				service: "s3",
			});
			const endpoint = new URL(options.endpoint ?? `https://s3.${region}.amazonaws.com`);
			const pathStyle = options.pathStyle ?? !!options.endpoint;
			base = pathStyle
				? `${endpoint.origin}${endpoint.pathname.replace(/\/$/, "")}/${options.bucket}`
				: `${endpoint.protocol}//${options.bucket}.${endpoint.host}`;
		}
		return { client, base };
	}

	function urlOf(key: string): string {
		if (!key) throw new Error("Storage keys can't be empty.");
		const parts = key.split("/");
		// A url's `.` and `..` segments are resolved before it's sent, so such a
		// key would reach another key, or (with the bucket in the path) another
		// bucket
		if (parts.some((part) => part === "." || part === "..")) {
			throw new Error(`Invalid storage key: "${key}"`);
		}
		return `${setup().base}/${parts.map(encodeURIComponent).join("/")}`;
	}

	async function send(url: string, init: RequestInit = {}): Promise<Response> {
		return setup().client.fetch(url, init);
	}

	async function fail(response: Response, what: string): Promise<never> {
		const body = await response.text();
		const code = /<Code>([^<]*)<\/Code>/.exec(body)?.[1];
		throw new Error(`S3 ${what} failed: ${response.status}${code ? ` ${code}` : ""}`);
	}

	return {
		async get(key) {
			const response = await send(urlOf(key));
			if (response.status === 404) return undefined;
			if (!response.ok) return fail(response, `get "${key}"`);
			const bytes = new Uint8Array(await response.arrayBuffer());
			const modified = response.headers.get("Last-Modified");
			return storedFile(key, bytes, {
				contentType: response.headers.get("Content-Type") ?? undefined,
				etag: response.headers.get("ETag") ?? undefined,
				uploaded: modified ? new Date(modified) : undefined,
			});
		},
		async put(key, value, putOptions) {
			const headers: Record<string, string> = {};
			if (putOptions?.contentType) headers["Content-Type"] = putOptions.contentType;
			const response = await send(urlOf(key), {
				method: "PUT",
				headers,
				body: (await toBytes(value)) as BodyInit,
			});
			if (!response.ok) await fail(response, `put "${key}"`);
		},
		async delete(key) {
			const response = await send(urlOf(key), { method: "DELETE" });
			if (!response.ok && response.status !== 404) await fail(response, `delete "${key}"`);
		},
		async list(listOptions) {
			const url = new URL(`${setup().base}/`);
			url.searchParams.set("list-type", "2");
			if (listOptions?.prefix) url.searchParams.set("prefix", listOptions.prefix);
			if (listOptions?.limit) url.searchParams.set("max-keys", String(listOptions.limit));
			if (listOptions?.cursor) url.searchParams.set("continuation-token", listOptions.cursor);
			const response = await send(url.toString());
			if (!response.ok) return fail(response, "list");
			return parseList(await response.text());
		},
		async signedUrl(key, signOptions) {
			const url = new URL(urlOf(key));
			url.searchParams.set("X-Amz-Expires", String(signOptions?.expiresIn ?? 3600));
			const signed = await setup().client.sign(url.toString(), {
				method: signOptions?.method ?? "GET",
				aws: { signQuery: true },
			});
			return signed.url;
		},
	};
}

/** The `AWS_*` variables, from the request's environment or the process's. */
function readEnv(): Record<string, string | undefined> {
	try {
		return env() as unknown as Record<string, string | undefined>;
	} catch {
		return typeof process !== "undefined" ? process.env : {};
	}
}

/** Reads a ListObjectsV2 response. */
export function parseList(xml: string): {
	files: { key: string; size: number; uploaded?: Date }[];
	cursor?: string;
} {
	const files = [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, item]) => {
		const modified = tag(item, "LastModified");
		return {
			key: tag(item, "Key") ?? "",
			size: Number(tag(item, "Size") ?? 0),
			uploaded: modified ? new Date(modified) : undefined,
		};
	});
	const truncated = tag(xml, "IsTruncated") === "true";
	return { files, cursor: truncated ? tag(xml, "NextContinuationToken") : undefined };
}

function tag(xml: string, name: string): string | undefined {
	const value = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml)?.[1];
	return value === undefined ? undefined : decodeXml(value);
}

function decodeXml(value: string): string {
	return value.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_, entity: string) => {
		switch (entity.toLowerCase()) {
			case "lt":
				return "<";
			case "gt":
				return ">";
			case "amp":
				return "&";
			case "quot":
				return '"';
			case "apos":
				return "'";
		}
		return String.fromCodePoint(
			entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1)),
		);
	});
}

export { s3 };
