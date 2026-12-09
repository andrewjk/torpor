import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import { addVary } from "./withHeaders";

export interface CompressOptions {
	/** The smallest body to compress, in bytes, when its size is known (default 1024) */
	threshold?: number;
	/** The encodings to use, in order of preference (default gzip, then deflate) */
	encodings?: readonly ("gzip" | "deflate")[];
}

const COMPRESSIBLE =
	/^(text\/|application\/(json|javascript|xml|[\w.+-]+\+(json|xml))|image\/svg\+xml)/i;

/**
 * Compresses text responses (HTML, JSON, JavaScript, CSS, SVG...) for
 * browsers that accept it. For Node servers without a proxy that does it:
 * Cloudflare compresses responses itself.
 *
 * ```ts
 * site.middleware.push(compress());
 * ```
 */
export default function compress(options: CompressOptions = {}): MiddlewareFunction {
	const threshold = options.threshold ?? 1024;
	const encodings = options.encodings ?? ["gzip", "deflate"];
	return {
		exit(ev) {
			const response = ev.response;
			if (!response?.body || ev.request.method === "HEAD") return;
			if (response.status === 204 || response.status === 206 || response.status === 304) return;
			const headers = response.headers;
			if (headers.has("Content-Encoding")) return;
			if (/\bno-transform\b/i.test(headers.get("Cache-Control") ?? "")) return;
			if (!COMPRESSIBLE.test(headers.get("Content-Type") ?? "")) return;
			const length = headers.get("Content-Length");
			if (length !== null && Number(length) < threshold) return;
			const encoding = encodings.find((e) => accepts(ev.request.headers.get("Accept-Encoding"), e));
			if (!encoding) {
				// Still vary, so a cache doesn't hand this to a browser that accepts it
				const copy = new Response(response.body, response);
				addVary(copy.headers, "Accept-Encoding");
				return copy;
			}
			const compressed = new Response(
				response.body.pipeThrough(new CompressionStream(encoding)),
				response,
			);
			compressed.headers.set("Content-Encoding", encoding);
			compressed.headers.delete("Content-Length");
			addVary(compressed.headers, "Accept-Encoding");
			// The bytes differ now, so a strong ETag would be wrong
			const etag = compressed.headers.get("ETag");
			if (etag && !etag.startsWith("W/")) compressed.headers.set("ETag", `W/${etag}`);
			return compressed;
		},
	};
}

/** Whether an `Accept-Encoding` header accepts an encoding (with a q above 0). */
function accepts(header: string | null, encoding: string): boolean {
	for (const part of (header ?? "").split(",")) {
		const [name, ...params] = part.trim().toLowerCase().split(";");
		if (name !== encoding && name !== "*") continue;
		const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
		return q === undefined || Number(q.slice(2)) > 0;
	}
	return false;
}
