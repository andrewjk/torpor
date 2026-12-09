import { storedFile, toBytes } from "./storedFile";
import type { KvDriver, MailDriver, MailMessage, StorageDriver } from "./types";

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

/**
 * Key-value storage in memory, for tests and single-process sites. Entries
 * are lost when the process ends, and aren't shared between processes.
 */
export function memoryKv(): KvDriver {
	const entries = new Map<string, { json: string; expires?: number }>();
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
