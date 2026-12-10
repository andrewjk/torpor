import type MiddlewareFunction from "../server/types/MiddlewareFunction";

export interface BodyLimitOptions {
	/** The most bytes a request body may have */
	max: number;
	/** The response for a body that's too big (default a plain 413) */
	onTooLarge?: (size: number | undefined) => Response;
}

/**
 * Refuses request bodies over a size, with a 413, before they're read. A
 * body without a `Content-Length` is read up to the limit to check it.
 *
 * ```ts
 * export default {
 * 	middleware: [bodyLimit({ max: 1024 * 1024 })],
 * 	post: async (event) => created(await savePost(await event.json())),
 * } satisfies ServerEndPoint;
 * ```
 */
export default function bodyLimit(options: BodyLimitOptions): MiddlewareFunction {
	const tooLarge = (size?: number) =>
		options.onTooLarge?.(size) ?? new Response("Payload Too Large", { status: 413 });
	return {
		async enter(ev) {
			const request = ev.request;
			if (!request.body) return;
			const length = request.headers.get("Content-Length");
			// (Only a whole number is a length: anything else is read to check)
			if (length !== null && /^\d+$/.test(length.trim())) {
				const size = Number(length);
				return size > options.max ? tooLarge(size) : undefined;
			}
			// No length given (e.g. chunked): read it, but no more than the limit
			const reader = request.body.getReader();
			const chunks: Uint8Array[] = [];
			let size = 0;
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				size += value.byteLength;
				if (size > options.max) {
					await reader.cancel();
					return tooLarge();
				}
				chunks.push(value);
			}
			const body = new Uint8Array(size);
			let offset = 0;
			for (const chunk of chunks) {
				body.set(chunk, offset);
				offset += chunk.byteLength;
			}
			ev.request = new Request(request.url, {
				method: request.method,
				headers: request.headers,
				body,
				signal: request.signal,
			});
		},
	};
}
