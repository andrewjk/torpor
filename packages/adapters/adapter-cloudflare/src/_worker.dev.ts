// The dev counterpart of the production `_worker.ts`. This file is loaded by
// `@cloudflare/vite-plugin` into workerd (via the Vite module runner, so HMR
// works) and is pointed at by the `main` override in the adapter's dev plugin.
//
// Imports here resolve from the consuming site's `node_modules` (just like the
// Node-runtime dev plugin's `vite.ssrLoadModule` paths), and the template is
// provided by the `virtual:torpor-template` module exposed by the adapter's
// companion Vite plugin (which applies `transformIndexHtml` Node-side).

import { Server, deliver, load, runSchedule } from "@torpor/build/dev";
// @ts-ignore
import template from "virtual:torpor-template";

// Send all requests through Server to handle middleware, cookies, headers, etc
const server = new Server();
server.add("*", async (ev: any) => {
	try {
		return await load(ev, template);
	} catch (e: any) {
		console.log("ERROR:", e);
		return new Response(null, {
			status: 500,
		});
	}
});

export default {
	async fetch(request: Request, env: any, ctx: any): Promise<Response> {
		// Put adapter-specific functionality in the `adapter` property of
		// globalThis for now, matching the production _worker.ts. `ctx` is the
		// execution context, so handlers can schedule background work with
		// `globalThis.adapter.ctx.waitUntil(...)`
		// @ts-ignore
		globalThis.adapter = { env, ctx };
		return await server.fetch(request);
	},

	// Cron triggers run the site's schedules with that cron expression
	async scheduled(controller: any, env: any, ctx: any): Promise<void> {
		// @ts-ignore
		globalThis.adapter = { env, ctx };
		await runSchedule(controller.cron, new Date(controller.scheduledTime));
	},

	// Messages from a consumer binding go to the site's consumer for the
	// queue with the same name. A message whose consumer throws is retried,
	// as the queue's consumer settings (max_retries etc) allow
	async queue(batch: any, env: any, ctx: any): Promise<void> {
		// @ts-ignore
		globalThis.adapter = { env, ctx };
		for (const message of batch.messages) {
			try {
				await deliver(batch.queue, {
					id: message.id,
					body: message.body,
					attempts: message.attempts,
					timestamp: message.timestamp,
				});
				message.ack();
			} catch (e) {
				console.log(`ERROR: a message to the "${batch.queue}" queue failed:`, e);
				message.retry();
			}
		}
	},
};
