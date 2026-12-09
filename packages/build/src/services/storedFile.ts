import type { StorageValue, StoredFile } from "./types";

/** Turns a value to be stored into bytes. */
export async function toBytes(value: StorageValue): Promise<Uint8Array> {
	if (typeof value === "string") return new TextEncoder().encode(value);
	if (value instanceof Uint8Array) return value;
	if (value instanceof ArrayBuffer) return new Uint8Array(value);
	if (ArrayBuffer.isView(value)) {
		return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
	}
	return new Uint8Array(await new Response(value as Blob | ReadableStream).arrayBuffer());
}

/** Makes a stored file from its bytes, for drivers that read whole files. */
export function storedFile(
	key: string,
	bytes: Uint8Array,
	meta: { contentType?: string; etag?: string; uploaded?: Date } = {},
): StoredFile {
	return {
		key,
		size: bytes.byteLength,
		...meta,
		get body() {
			return new Response(bytes as BodyInit).body!;
		},
		arrayBuffer: async () =>
			bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
		text: async () => new TextDecoder().decode(bytes),
	};
}
