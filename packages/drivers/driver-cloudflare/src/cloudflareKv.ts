import type { KvDriver } from "@torpor/build/services";
import binding from "./binding";
import type { KVNamespace } from "./types";

export interface CloudflareKvOptions {
	/** The KV namespace binding's name in wrangler.toml. Defaults to `KV` */
	binding?: string;
}

/**
 * Key-value storage in a Workers KV namespace, through its binding. KV is
 * eventually consistent, and its shortest `ttl` is 60 seconds.
 */
export default function cloudflareKv(options: CloudflareKvOptions = {}): KvDriver {
	const name = options.binding ?? "KV";
	const namespace = () =>
		binding<KVNamespace>(name, "Workers KV", `[[kv_namespaces]] binding = "${name}" id = "..."`);
	return {
		async get(key) {
			return (await namespace().get(key, "json")) ?? undefined;
		},
		async set(key, value, setOptions) {
			await namespace().put(
				key,
				JSON.stringify(value),
				setOptions?.ttl !== undefined
					? { expirationTtl: Math.max(60, Math.ceil(setOptions.ttl)) }
					: undefined,
			);
		},
		async delete(key) {
			await namespace().delete(key);
		},
	};
}
