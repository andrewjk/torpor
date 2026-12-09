import defineMiddleware, { type TypedMiddleware } from "../server/defineMiddleware";
import type ServerEvent from "../server/ServerEvent";
import safeEqual from "./safeEqual";

export interface BasicAuthOptions {
	/**
	 * The users who may sign in, by name, or a function that checks a name
	 * and password (e.g. against the environment, read per request)
	 */
	users:
		| Record<string, string>
		| ((username: string, password: string, ev: ServerEvent) => boolean | Promise<boolean>);
	/** Shown in the browser's sign-in prompt (default `Restricted`) */
	realm?: string;
}

/**
 * Asks for a user name and password with the browser's own prompt (HTTP
 * Basic authentication), e.g. to keep a staging site private, and adds the
 * user name to `appData` as `username`. Only use it over https.
 *
 * ```ts
 * site.middleware.push(
 * 	basicAuth({ users: (name, password) => name === "team" && password === env().STAGING_PASSWORD }),
 * );
 * ```
 */
export default function basicAuth(
	options: BasicAuthOptions,
): TypedMiddleware<{ username: string }> {
	const realm = (options.realm ?? "Restricted").replace(/"/g, "");
	const unauthorized = () =>
		new Response("Unauthorized", {
			status: 401,
			headers: { "WWW-Authenticate": `Basic realm="${realm}", charset="UTF-8"` },
		});
	return defineMiddleware(async (ev) => {
		const header = ev.request.headers.get("Authorization") ?? "";
		const match = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(header);
		if (!match) return unauthorized();
		let decoded: string;
		try {
			decoded = new TextDecoder().decode(Uint8Array.from(atob(match[1]), (c) => c.charCodeAt(0)));
		} catch {
			return unauthorized();
		}
		const colon = decoded.indexOf(":");
		if (colon < 0) return unauthorized();
		const username = decoded.slice(0, colon);
		const password = decoded.slice(colon + 1);
		const users = options.users;
		const ok =
			typeof users === "function"
				? await users(username, password, ev)
				: Object.hasOwn(users, username)
					? await safeEqual(users[username], password)
					: // Compare anyway, so a wrong name takes as long as a wrong password
						(await safeEqual(password, password), false);
		return ok ? { username } : unauthorized();
	});
}
