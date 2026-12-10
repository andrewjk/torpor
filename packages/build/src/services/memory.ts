import { storedFile, toBytes } from "./storedFile";
import { deliver, type QueueMessage } from "./jobs";
import type { KvDriver, MailDriver, MailMessage, QueueDriver, StorageDriver } from "./types";

/**
 * File storage in memory, for tests and trying things out. Everything is
 * lost when the process ends, and isn't shared between processes.
 */
export function memoryStorage(): StorageDriver {
	const files = new Map<string, { bytes: Uint8Array; contentType?: string; uploaded: Date }>();
	return {
		async get(key) {
			const file = files.get(key);
			return file
				? storedFile(key, file.bytes, { contentType: file.contentType, uploaded: file.uploaded })
				: undefined;
		},
		async put(key, value, options) {
			files.set(key, {
				bytes: await toBytes(value),
				contentType: options?.contentType,
				uploaded: new Date(),
			});
		},
		async delete(key) {
			files.delete(key);
		},
		async list(options) {
			const keys = [...files.keys()]
				.filter((key) => !options?.prefix || key.startsWith(options.prefix))
				.sort();
			const start = options?.cursor ? Number(options.cursor) : 0;
			const end = options?.limit ? start + options.limit : keys.length;
			return {
				files: keys.slice(start, end).map((key) => {
					const file = files.get(key)!;
					return { key, size: file.bytes.byteLength, uploaded: file.uploaded };
				}),
				cursor: end < keys.length ? String(end) : undefined,
			};
		},
	};
}

/** How often `memoryKv` clears out its expired entries, in milliseconds. */
const SWEEP_INTERVAL = 30_000;

/**
 * Key-value storage in memory, for tests and single-process sites. Entries
 * are lost when the process ends, and aren't shared between processes.
 */
export function memoryKv(): KvDriver {
	const entries = new Map<string, { json: string; expires?: number }>();
	// Expired entries that are never read again (e.g. a rate limit's counts)
	// would otherwise stay for good, so they're cleared out every so often
	let nextSweep = 0;
	const sweep = (now: number) => {
		if (now < nextSweep) return;
		nextSweep = now + SWEEP_INTERVAL;
		for (const [key, entry] of entries) {
			if (entry.expires !== undefined && entry.expires <= now) entries.delete(key);
		}
	};
	return {
		async get(key) {
			const entry = entries.get(key);
			if (!entry) return undefined;
			if (entry.expires !== undefined && entry.expires <= Date.now()) {
				entries.delete(key);
				return undefined;
			}
			return JSON.parse(entry.json);
		},
		async set(key, value, options) {
			sweep(Date.now());
			entries.set(key, {
				// Stored as JSON, as other drivers do, so a value that can't
				// round-trip fails here too
				json: JSON.stringify(value),
				expires: options?.ttl !== undefined ? Date.now() + options.ttl * 1000 : undefined,
			});
		},
		async delete(key) {
			entries.delete(key);
		},
	};
}

/**
 * A mail driver that prints messages to the console instead of sending
 * them, for development.
 */
export function logMail(options: { from?: string } = {}): MailDriver {
	let count = 0;
	return {
		async send(message) {
			const from = message.from ?? options.from ?? "(no sender)";
			const to = [message.to].flat().join(", ");
			console.log(
				`\n[torpor] Mail (not sent)\nFrom: ${from}\nTo: ${to}\nSubject: ${message.subject}\n\n` +
					`${message.text ?? message.html ?? ""}\n`,
			);
			return { id: `log-${++count}` };
		},
	};
}

/** A mail driver that keeps the messages it's sent, for tests. */
export interface FakeMailDriver extends MailDriver {
	/** The messages sent, oldest first */
	sent: MailMessage[];
}

/**
 * A mail driver that records messages instead of sending them, for tests:
 *
 * ```ts
 * const mail = fakeMail();
 * site.mail = mail;
 * // ...
 * expect(mail.sent[0].subject).toBe("Welcome");
 * ```
 */
export function fakeMail(options: { from?: string } = {}): FakeMailDriver {
	const sent: MailMessage[] = [];
	return {
		sent,
		async send(message) {
			sent.push({ ...message, from: message.from ?? options.from });
			return { id: `fake-${sent.length}` };
		},
	};
}

/**
 * A queue in this process's memory, which delivers messages to the site's
 * consumers (`site.addQueue`), retrying a message whose consumer throws.
 * Messages that are waiting are lost when the process ends, so it suits
 * development and single-process sites whose jobs can be lost.
 */
export function memoryQueue(
	options: {
		/** Times to retry a message whose consumer throws (default 3) */
		maxRetries?: number;
		/** Seconds before the first retry, doubling each time (default 5) */
		retryDelay?: number;
	} = {},
): QueueDriver {
	const maxRetries = options.maxRetries ?? 3;
	const retryDelay = options.retryDelay ?? 5;
	return {
		async send(queue, body, sendOptions) {
			const message: QueueMessage = {
				id: crypto.randomUUID(),
				// Copied, as a platform's queue would, so later changes to the
				// value don't reach the consumer
				body: structuredClone(body),
				attempts: 0,
				timestamp: new Date(),
			};
			const attempt = async () => {
				message.attempts++;
				try {
					await deliver(queue, { ...message });
				} catch (error) {
					if (message.attempts > maxRetries) {
						console.error(
							`[torpor] A message to the "${queue}" queue failed ${message.attempts} times, and was dropped:`,
							error,
						);
						return;
					}
					console.error(
						`[torpor] A message to the "${queue}" queue failed, and will be retried:`,
						error,
					);
					setTimeout(attempt, retryDelay * 1000 * 2 ** (message.attempts - 1));
				}
			};
			setTimeout(attempt, (sendOptions?.delay ?? 0) * 1000);
		},
	};
}

/** A queue that keeps the messages it's sent, for tests. */
export interface FakeQueueDriver extends QueueDriver {
	/** The messages sent and not yet delivered */
	sent: { queue: string; body: unknown; delay?: number }[];
	/**
	 * Delivers the messages sent so far (and any their consumers send) to
	 * the site's consumers, in order; throws if a consumer does
	 */
	drain(): Promise<void>;
}

/** A queue that keeps the messages it's sent until `drain()`, for tests. */
export function fakeQueue(): FakeQueueDriver {
	const driver: FakeQueueDriver = {
		sent: [],
		async send(queue, body, options) {
			driver.sent.push({ queue, body: structuredClone(body), delay: options?.delay });
		},
		async drain() {
			while (driver.sent.length) {
				const { queue, body } = driver.sent.shift()!;
				await deliver(queue, { id: crypto.randomUUID(), body, attempts: 1, timestamp: new Date() });
			}
		},
	};
	return driver;
}
