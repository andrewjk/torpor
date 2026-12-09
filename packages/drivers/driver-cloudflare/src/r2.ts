import type { StorageDriver } from "@torpor/build/services";
import binding from "./binding";
import type { R2Bucket } from "./types";

export interface R2Options {
	/** The R2 bucket binding's name in wrangler.toml. Defaults to `BUCKET` */
	binding?: string;
}

/**
 * File storage in an R2 bucket, through its binding. (For signed urls, use
 * `s3()` from `@torpor/driver-s3` with R2's S3 api and keys instead.)
 */
export default function r2(options: R2Options = {}): StorageDriver {
	const name = options.binding ?? "BUCKET";
	const bucket = () =>
		binding<R2Bucket>(name, "R2", `[[r2_buckets]] binding = "${name}" bucket_name = "my-bucket"`);
	return {
		async get(key) {
			const object = await bucket().get(key);
			if (!object) return undefined;
			return {
				key: object.key,
				size: object.size,
				contentType: object.httpMetadata?.contentType,
				etag: object.httpEtag,
				uploaded: object.uploaded,
				body: object.body,
				arrayBuffer: () => object.arrayBuffer(),
				text: () => object.text(),
			};
		},
		async put(key, value, putOptions) {
			await bucket().put(key, value, {
				httpMetadata: putOptions?.contentType ? { contentType: putOptions.contentType } : undefined,
			});
		},
		async delete(key) {
			await bucket().delete(key);
		},
		async list(listOptions) {
			const result = await bucket().list(listOptions);
			return {
				files: result.objects.map((object) => ({
					key: object.key,
					size: object.size,
					uploaded: object.uploaded,
				})),
				cursor: result.truncated ? result.cursor : undefined,
			};
		},
	};
}
