import cloudflareEmail, { type CloudflareEmailOptions } from "./cloudflareEmail";
import cloudflareKv, { type CloudflareKvOptions } from "./cloudflareKv";
import d1, { type D1Options } from "./d1";
import r2, { type R2Options } from "./r2";

export { cloudflareEmail, cloudflareKv, d1, r2 };
export type { CloudflareEmailOptions, CloudflareKvOptions, D1Options, R2Options };
export type { D1Database, KVNamespace, R2Bucket, SendEmail } from "./types";
