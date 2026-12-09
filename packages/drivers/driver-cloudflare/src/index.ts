import cloudflareEmail, { type CloudflareEmailOptions } from "./cloudflareEmail";
import cloudflareKv, { type CloudflareKvOptions } from "./cloudflareKv";
import cloudflareQueue, { type CloudflareQueueOptions, queueBinding } from "./cloudflareQueue";
import d1, { type D1Options } from "./d1";
import r2, { type R2Options } from "./r2";

export { cloudflareEmail, cloudflareKv, cloudflareQueue, d1, queueBinding, r2 };
export type {
	CloudflareEmailOptions,
	CloudflareKvOptions,
	CloudflareQueueOptions,
	D1Options,
	R2Options,
};
export type { D1Database, KVNamespace, Queue, R2Bucket, SendEmail } from "./types";
