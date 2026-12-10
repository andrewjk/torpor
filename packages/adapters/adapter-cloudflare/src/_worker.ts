// @ts-ignore
import Server from "%SERVER_CLASS%";
// @ts-ignore
import { deliver, load, runSchedule } from "%SERVER_SCRIPT%";

// This file has the above imports replaced and is then compiled to create a
// Cloudflare Pages worker file

// The backticks around %HTML_TEMPLATE% keep this file parseable; postbuild
// replaces the whole literal with a JSON string, or `undefined` for
// endpoints-only sites with no site.html
const template: string | undefined = `%HTML_TEMPLATE%`;

// Send all requests through Server to handle middleware, cookies, headers, etc
const server = new Server();
server.add("*", async (ev: any) => {
	try {
		// Render the app HTML (or fetch server data etc) via serverEntry's
		// exported `load` function
		return await load(ev, template);
	} catch (e: any) {
		// TODO: Message?
		console.log("ERROR:", e);
		return new Response(null, {
			status: 500,
		});
	}
});

export default {
	async fetch(request: Request, env: any, ctx: any): Promise<any> {
		// Put adapter-specific functionality in the `adapter` property of
		// globalThis for now. `ctx` is the execution context, so handlers can
		// schedule background work with `globalThis.adapter.ctx.waitUntil(...)`
		// @ts-ignore
		globalThis.adapter = { env, ctx };

		const url = new URL(request.url);

		// Serve dist/client/assets statically
		if (url.pathname.startsWith("/assets/")) {
			return env.ASSETS.fetch(request);
		}

		// Every request (GET, POST, etc) goes through loadEndPoint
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
