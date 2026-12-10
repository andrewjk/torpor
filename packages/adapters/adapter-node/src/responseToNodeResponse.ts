import { ServerResponse } from "node:http";
import { Http2ServerResponse } from "node:http2";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { isArrayBufferView } from "node:util/types";
import { INTERNAL_BODY } from "./constants";

export default async function responseToNodeResponse(
	res: Response,
	outgoing: ServerResponse | Http2ServerResponse,
): Promise<void> {
	// Each cookie has its own Set-Cookie header, which `forEach` gives one at
	// a time: setting them one by one would leave only the last
	res.headers.forEach((value, key) => {
		if (key !== "set-cookie") outgoing.setHeader(key, value);
	});
	const cookies = res.headers.getSetCookie();
	if (cookies.length) outgoing.setHeader("set-cookie", cookies);

	// The body the response was constructed with, when the adapter's
	// `Response` recorded it (see `createFetchHandler`). Responses built
	// without its constructor (`Response.json`, or by another realm's fetch)
	// have none recorded, and their body is streamed instead
	const body = INTERNAL_BODY in res ? (res as any)[INTERNAL_BODY] : undefined;

	// `writeHead(status)` uses node's standard reason phrase for the code
	// (the same one undici's `statusText` carries)
	// @ts-ignore
	outgoing.writeHead(res.status);

	if (typeof body === "string" || body instanceof Uint8Array) {
		outgoing.end(body);
	} else if (body instanceof ArrayBuffer) {
		outgoing.end(new Uint8Array(body));
	} else if (isArrayBufferView(body)) {
		outgoing.end(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
	} else if (res.body) {
		// Anything else (a stream, Blob, FormData, URLSearchParams, or a body
		// that wasn't recorded) is streamed through as it arrives, which SSE
		// and long-lived responses need. Flush the headers before the first
		// chunk so the client sees the response immediately, and await the
		// pipeline so errors tear the stream down cleanly
		if ("flushHeaders" in outgoing) {
			outgoing.flushHeaders();
		}
		await pipeline(
			Readable.fromWeb(res.body as import("node:stream/web").ReadableStream),
			outgoing,
		);
	} else {
		outgoing.end();
	}
}
