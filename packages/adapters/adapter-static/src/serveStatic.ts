import { promises as fs } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";

const CONTENT_TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".mjs": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".xml": "application/xml; charset=utf-8",
	".txt": "text/plain; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".gif": "image/gif",
	".webp": "image/webp",
	".avif": "image/avif",
	".ico": "image/x-icon",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".map": "application/json; charset=utf-8",
	".wasm": "application/wasm",
};

/**
 * Finds the file for a request path in a static site folder, the way most
 * static hosts do: the file itself, or `index.html` in the folder. Returns
 * undefined when there's no such file, or the path escapes the folder.
 */
export async function resolveFile(folder: string, pathname: string): Promise<string | undefined> {
	let decoded: string;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return undefined;
	}
	const file = path.resolve(folder, "." + decoded);
	const rel = path.relative(folder, file);
	if (rel.startsWith("..") || path.isAbsolute(rel)) return undefined;
	for (const candidate of [file, path.join(file, "index.html")]) {
		try {
			if ((await fs.stat(candidate)).isFile()) return candidate;
		} catch {
			// Try the next candidate
		}
	}
	return undefined;
}

/**
 * Creates a server for previewing a static site folder, like a static host:
 * files are served as they are, folders serve their `index.html`, and
 * anything else gets `404.html` (when there is one) with a 404 status. The
 * base path, when the site has one, is stripped from request paths.
 */
export function createStaticServer(folder: string, basePath = ""): Server {
	return createServer(async (request, response) => {
		try {
			let pathname = new URL(request.url ?? "/", "http://localhost").pathname;
			if (basePath) {
				if (pathname !== basePath && !pathname.startsWith(basePath + "/")) {
					return await sendNotFound(folder, response);
				}
				pathname = pathname.slice(basePath.length) || "/";
			}
			const file = await resolveFile(folder, pathname);
			if (!file) {
				return await sendNotFound(folder, response);
			}
			response.writeHead(200, { "Content-Type": contentType(file) });
			response.end(request.method === "HEAD" ? undefined : await fs.readFile(file));
		} catch (error) {
			console.error("[torpor] Unhandled error while serving a static file:", error);
			if (!response.headersSent) response.writeHead(500);
			response.end();
		}
	});
}

async function sendNotFound(
	folder: string,
	response: import("node:http").ServerResponse,
): Promise<void> {
	const notFound = path.join(folder, "404.html");
	try {
		const html = await fs.readFile(notFound);
		response.writeHead(404, { "Content-Type": CONTENT_TYPES[".html"] });
		response.end(html);
	} catch {
		response.writeHead(404, { "Content-Type": CONTENT_TYPES[".txt"] });
		response.end("Not Found");
	}
}

function contentType(file: string): string {
	return CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}
