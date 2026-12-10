import { type IncomingMessage } from "node:http";
import { Http2ServerRequest } from "node:http2";
import { Readable } from "node:stream";
import flattenHeaders from "./flattenHeaders";

// From https://stackoverflow.com/a/78849544
// and https://gist.github.com/marvinhagemeister/cc236ec97235ce0305ae9d48a24a607d

/** How requests' urls are made, for a server that's behind a proxy. */
export interface RequestOptions {
	/**
	 * The site's public origin, e.g. `https://example.com`, for a server
	 * behind a proxy that ends TLS (which would otherwise see `http` urls, and
	 * refuse the site's own form posts as cross-site). Requests' urls then
	 * have it, whatever their `Host` header says.
	 */
	origin?: string;
	/**
	 * The protocol of requests' urls, for a platform that always serves the
	 * function over https, with the public host in the `Host` header
	 */
	protocol?: "http" | "https";
}

/** A request that can't be turned into a `Request`, which gets a 400. */
export class BadRequestError extends Error {}

/** A host name, IPv4 address or bracketed IPv6 address, with an optional port. */
const HOST = /^([A-Za-z0-9._-]+|\[[0-9A-Fa-f:.]+\])(:\d{1,5})?$/;

/** The origin in `options`, checked (so a bad one fails when the server starts). */
export function requestOrigin(options: RequestOptions = {}): string | undefined {
	if (!options.origin) return undefined;
	let url: URL;
	try {
		url = new URL(options.origin);
	} catch {
		throw new Error(`"${options.origin}" isn't an origin: use e.g. https://example.com`);
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		throw new Error(`"${options.origin}" isn't an origin: use e.g. https://example.com`);
	}
	return url.origin;
}

export default async function nodeMessageToRequest(
	req: IncomingMessage | Http2ServerRequest,
	options: RequestOptions = {},
): Promise<Request> {
	// Build the full url
	let path = req.url;
	if (path === undefined) {
		throw new Error(`Empty request URL`);
	}
	if (!path.startsWith("/")) {
		path = "/" + path;
	}
	let origin = requestOrigin(options);
	if (!origin) {
		const { host } = req.headers;
		// The host becomes part of the url, so one with anything else in it
		// (a path, a query, credentials) could change where the request goes
		if (host == undefined || !HOST.test(host)) {
			throw new BadRequestError(
				host == undefined ? `Missing "Host" header` : `Invalid "Host" header`,
			);
		}
		const protocol =
			options.protocol ?? ("encrypted" in req.socket && req.socket.encrypted ? "https" : "http");
		origin = `${protocol}://${host}`;
	}
	const url = `${origin}${path}`;

	// Flatten the headers
	const headers = flattenHeaders(req.headers);

	// Convert body to Buffer if applicable
	const body =
		req.method !== "GET" && req.method !== "HEAD"
			? // @ts-ignore
				(Readable.toWeb(req) as ReadableStream) // await readableToBuffer(req)
			: null;

	return new Request(url, {
		method: req.method,
		headers: headers,
		// eslint-disable-next-line no-invalid-fetch-options
		body: body,
		// @ts-ignore this is needed for using a Readable for some reason
		duplex: "half",
	});
}
