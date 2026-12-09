import type { QueueDriver } from "@torpor/build/services";
import binding from "./binding";
import type { Queue } from "./types";

export interface CloudflareQueueOptions {
	/**
	 * The producer binding of each queue, by name. Defaults to `QUEUE_` and
	 * the queue's name in capitals, e.g. `QUEUE_EMAILS` for `emails`
	 */
	bindings?: Record<string, string>;
}

/**
 * Cloudflare Queues, through a producer binding for each queue in
 * wrangler.toml. The worker hands each message from a consumer binding to
 * the consumer with the queue's name (`site.addQueue`), so name the queues
 * in Cloudflare as in site.config.ts.
 */
export default function cloudflareQueue(options: CloudflareQueueOptions = {}): QueueDriver {
	return {
		async send(queue, body, sendOptions) {
			const name = options.bindings?.[queue] ?? queueBinding(queue);
			await binding<Queue>(
				name,
				"queue",
				`[[queues.producers]] queue = "${queue}" binding = "${name}"`,
			).send(body, { delaySeconds: sendOptions?.delay });
		},
	};
}

/** The default producer binding for a queue: e.g. `QUEUE_EMAILS` for `emails`. */
export function queueBinding(queue: string): string {
	return `QUEUE_${queue.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
}
