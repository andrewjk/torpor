import type { Drivers } from "@torpor/build/services";
import cloudflareEmail from "./cloudflareEmail";
import cloudflareKv from "./cloudflareKv";
import cloudflareQueue from "./cloudflareQueue";
import d1 from "./d1";
import r2 from "./r2";

/**
 * The drivers a Cloudflare site uses for the services it doesn't set, each
 * through a binding in wrangler.toml: an R2 bucket (`BUCKET`), a KV
 * namespace (`KV`), a D1 database (`DB`), Email Service (`EMAIL`) and a
 * queue for each queue (e.g. `QUEUE_EMAILS`). A
 * missing binding is only an error when its service is used.
 */
const drivers: Drivers = {
	storage: r2(),
	kv: cloudflareKv(),
	mail: cloudflareEmail(),
	db: d1(),
	queue: cloudflareQueue(),
};

export default drivers;
