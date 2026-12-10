const LOOPBACK = ["127.0.0.1", "localhost", "[::1]"];

/**
 * The `Host` headers the loopback server answers: the names for this machine,
 * with the server's port. `undefined` (any host) when the server was bound to
 * something else, which the app chose to open to the network.
 *
 * A request for another host comes from outside the app: a web page whose
 * domain was pointed at 127.0.0.1 (DNS rebinding) would otherwise be able to
 * read the app's pages and data from the user's browser.
 */
export function allowedHosts(host: string, port: number): Set<string> | undefined {
	const name = host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;
	if (!LOOPBACK.includes(name.toLowerCase())) return undefined;
	// (As a url gives them, e.g. without a default port)
	return new Set(LOOPBACK.map((loopback) => new URL(`http://${loopback}:${port}`).host));
}

/** Whether a request is for one of the allowed hosts. */
export function isAllowedHost(request: Request, allowed: Set<string> | undefined): boolean {
	return !allowed || allowed.has(new URL(request.url).host);
}
