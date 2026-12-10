import defineMiddleware, { type TypedMiddleware } from "../server/defineMiddleware";
import type ServerEvent from "../server/ServerEvent";

/** The registered claims of a JSON Web Token, and any others. */
export interface JwtPayload {
	sub?: string;
	iss?: string;
	aud?: string | string[];
	/** Expires at, in seconds since 1970 */
	exp?: number;
	/** Not before, in seconds since 1970 */
	nbf?: number;
	/** Issued at, in seconds since 1970 */
	iat?: number;
	[claim: string]: unknown;
}

export type JwtAlgorithm = "HS256" | "HS384" | "HS512";

/** A secret, or a function that gets it per request (e.g. from `env()`). */
type Secret = string | ((ev: ServerEvent) => string | Promise<string>);

export interface JwtOptions {
	/** The secret the tokens are signed with */
	secret: Secret;
	/** The algorithms accepted (default HS256) */
	algorithms?: readonly JwtAlgorithm[];
	/** Where the token is: a cookie's name; otherwise the `Authorization: Bearer` header */
	cookie?: string;
	/** The issuer tokens must have, if any */
	issuer?: string;
	/** The audience tokens must have, if any */
	audience?: string;
	/** Seconds of leeway for clocks that differ, for `exp` and `nbf` (default 0) */
	clockTolerance?: number;
}

const HASHES: Record<JwtAlgorithm, string> = {
	HS256: "SHA-256",
	HS384: "SHA-384",
	HS512: "SHA-512",
};

/**
 * Checks a JSON Web Token signed with a shared secret (HMAC: HS256, HS384
 * or HS512), from the `Authorization: Bearer` header or a cookie, and adds
 * its payload to `appData` as `jwt`. A request without a valid token gets a
 * 401.
 *
 * ```ts
 * const auth = jwt<{ sub: string; role: "admin" | "user" }>({ secret: (ev) => env().JWT_SECRET });
 *
 * export default {
 * 	middleware: [auth],
 * 	get: async (event) => ok({ id: event.appData.jwt.sub }),
 * } satisfies ServerEndPoint<"/api/me", {}, [typeof auth]>;
 * ```
 */
export default function jwt<Payload extends object = JwtPayload>(
	options: JwtOptions,
): TypedMiddleware<{ jwt: Payload & JwtPayload }> {
	const unauthorized = (reason: string) =>
		new Response("Unauthorized", {
			status: 401,
			headers: options.cookie
				? {}
				: { "WWW-Authenticate": `Bearer error="invalid_token", error_description="${reason}"` },
		});
	return defineMiddleware(async (ev) => {
		const token = options.cookie
			? ev.cookies.get(options.cookie)
			: /^Bearer\s+(\S+)$/i.exec(ev.request.headers.get("Authorization") ?? "")?.[1];
		if (!token) return unauthorized("No token");
		const secret = typeof options.secret === "function" ? await options.secret(ev) : options.secret;
		const result = await verifyJwt<Payload>(token, secret, options);
		return "error" in result ? unauthorized(result.error) : { jwt: result.payload };
	});
}

/**
 * Checks a JSON Web Token's signature and claims, returning its payload or
 * why it isn't valid.
 */
export async function verifyJwt<Payload extends object = JwtPayload>(
	token: string,
	secret: string,
	options: Omit<JwtOptions, "secret" | "cookie"> = {},
): Promise<{ payload: Payload & JwtPayload } | { error: string }> {
	requireSecret(secret);
	const parts = token.split(".");
	if (parts.length !== 3) return { error: "Malformed token" };
	let header: { alg?: string };
	let payload: JwtPayload;
	try {
		header = JSON.parse(decodeText(parts[0]));
		payload = JSON.parse(decodeText(parts[1]));
	} catch {
		return { error: "Malformed token" };
	}
	if (!header || typeof header !== "object") return { error: "Malformed token" };
	const algorithms = options.algorithms ?? ["HS256"];
	const alg = header.alg as JwtAlgorithm;
	// Only the algorithms asked for: never "none", or one the token picks
	if (!algorithms.includes(alg) || !HASHES[alg]) return { error: "Algorithm not allowed" };
	let signature: Uint8Array;
	try {
		signature = decodeBytes(parts[2]);
	} catch {
		return { error: "Malformed token" };
	}
	const key = await hmacKey(secret, alg, "verify");
	const valid = await crypto.subtle.verify(
		"HMAC",
		key,
		signature as BufferSource,
		new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
	);
	if (!valid) return { error: "Invalid signature" };
	if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
		return { error: "Malformed token" };
	}
	const now = Math.floor(Date.now() / 1000);
	const tolerance = options.clockTolerance ?? 0;
	if (typeof payload.exp === "number" && now - tolerance >= payload.exp) {
		return { error: "Token expired" };
	}
	if (typeof payload.nbf === "number" && now + tolerance < payload.nbf) {
		return { error: "Token not valid yet" };
	}
	if (options.issuer !== undefined && payload.iss !== options.issuer) {
		return { error: "Wrong issuer" };
	}
	if (options.audience !== undefined) {
		const audiences = [payload.aud].flat();
		if (!audiences.includes(options.audience)) return { error: "Wrong audience" };
	}
	return { payload: payload as Payload & JwtPayload };
}

/**
 * Makes a JSON Web Token signed with a shared secret, e.g. when a user
 * signs in, or in tests.
 */
export async function signJwt(
	payload: JwtPayload,
	secret: string,
	options: {
		/** Default HS256 */
		algorithm?: JwtAlgorithm;
		/** Seconds until it expires, setting `exp` (and `iat`) */
		expiresIn?: number;
	} = {},
): Promise<string> {
	requireSecret(secret);
	const alg = options.algorithm ?? "HS256";
	const now = Math.floor(Date.now() / 1000);
	const claims =
		options.expiresIn === undefined
			? payload
			: { iat: now, ...payload, exp: now + options.expiresIn };
	const body = `${encodeText(JSON.stringify({ alg, typ: "JWT" }))}.${encodeText(JSON.stringify(claims))}`;
	const key = await hmacKey(secret, alg, "sign");
	const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
	return `${body}.${encodeBytes(new Uint8Array(signature))}`;
}

/**
 * Fails when there's no secret (e.g. an environment variable that isn't
 * set), rather than signing and checking tokens with an empty one, which
 * anyone could forge.
 */
function requireSecret(secret: string): void {
	if (typeof secret !== "string" || !secret) {
		throw new Error("A JSON Web Token needs a secret: the one given is empty (is it set?).");
	}
}

function hmacKey(secret: string, alg: JwtAlgorithm, use: "sign" | "verify"): Promise<CryptoKey> {
	return crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: HASHES[alg] },
		false,
		[use],
	);
}

function decodeBytes(text: string): Uint8Array {
	if (!/^[A-Za-z0-9_-]*$/.test(text)) throw new Error("Not base64url");
	const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
	return Uint8Array.from(atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)), (c) =>
		c.charCodeAt(0),
	);
}

function decodeText(text: string): string {
	return new TextDecoder().decode(decodeBytes(text));
}

function encodeBytes(bytes: Uint8Array): string {
	let binary = "";
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function encodeText(text: string): string {
	return encodeBytes(new TextEncoder().encode(text));
}
