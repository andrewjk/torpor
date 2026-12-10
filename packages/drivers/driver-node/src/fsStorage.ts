import { type StorageDriver, storedFile, toBytes } from "@torpor/build/services";
import { promises as fs } from "node:fs";
import path from "node:path";

export interface FsStorageOptions {
	/** The folder to keep files in, relative to the working directory. Defaults to `storage` */
	dir?: string;
}

/**
 * File storage in a folder on disk. Keys are paths inside the folder (`a/b.png`);
 * a key that would leave it (`../x`) is rejected. Each file's content type
 * is kept next to it, in a `.meta.json` file.
 */
export default function fsStorage(options: FsStorageOptions = {}): StorageDriver {
	const root = path.resolve(options.dir ?? "storage");

	function fileOf(key: string): string {
		const file = path.resolve(root, key);
		if (!key || file === root || !file.startsWith(root + path.sep) || isMeta(key)) {
			throw new Error(`Invalid storage key: "${key}"`);
		}
		return file;
	}

	async function readMeta(file: string): Promise<{ contentType?: string }> {
		try {
			return JSON.parse(await fs.readFile(`${file}.meta.json`, "utf8"));
		} catch {
			return {};
		}
	}

	return {
		async get(key) {
			const file = fileOf(key);
			let bytes: Uint8Array;
			let stat;
			try {
				[bytes, stat] = await Promise.all([fs.readFile(file), fs.stat(file)]);
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
				throw error;
			}
			const meta = await readMeta(file);
			return storedFile(key, bytes, {
				contentType: meta.contentType,
				uploaded: stat.mtime,
				etag: `"${stat.size.toString(16)}-${stat.mtimeMs.toString(16)}"`,
			});
		},
		async put(key, value, putOptions) {
			const file = fileOf(key);
			await fs.mkdir(path.dirname(file), { recursive: true });
			await fs.writeFile(file, await toBytes(value));
			if (putOptions?.contentType) {
				await fs.writeFile(
					`${file}.meta.json`,
					JSON.stringify({ contentType: putOptions.contentType }),
				);
			} else {
				await fs.rm(`${file}.meta.json`, { force: true });
			}
		},
		async delete(key) {
			const file = fileOf(key);
			await fs.rm(file, { force: true });
			await fs.rm(`${file}.meta.json`, { force: true });
		},
		async list(listOptions) {
			let entries: string[];
			try {
				entries = (await fs.readdir(root, { recursive: true })) as string[];
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code === "ENOENT") return { files: [] };
				throw error;
			}
			const keys: string[] = [];
			for (const entry of entries) {
				const key = entry.split(path.sep).join("/");
				if (isMeta(key)) continue;
				if (listOptions?.prefix && !key.startsWith(listOptions.prefix)) continue;
				const stat = await fs.stat(path.join(root, entry));
				if (stat.isFile()) keys.push(key);
			}
			keys.sort();
			const start = listOptions?.cursor ? Number(listOptions.cursor) : 0;
			const end = listOptions?.limit ? start + listOptions.limit : keys.length;
			const files = await Promise.all(
				keys.slice(start, end).map(async (key) => {
					const stat = await fs.stat(path.join(root, key));
					return { key, size: stat.size, uploaded: stat.mtime };
				}),
			);
			return { files, cursor: end < keys.length ? String(end) : undefined };
		},
	};
}

/**
 * Whether a key names a file's `.meta.json`, in any case (file systems can
 * ignore it) and with the trailing dots and spaces that Windows drops.
 */
function isMeta(key: string): boolean {
	return /\.meta\.json[. ]*$/i.test(key);
}
