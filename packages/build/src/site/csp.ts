import type CspOptions from "../types/CspOptions";

/** The CSP settings, after defaults. */
export type CspSettings = {
	directives: Record<string, string[]>;
	reportOnly: boolean;
	mode: "nonce" | "hash";
};

/** The policy used when `site.csp` doesn't set its directives. */
export const DEFAULT_DIRECTIVES: Record<string, string[]> = {
	"default-src": ["'self'"],
	"script-src": ["'self'"],
	"style-src": ["'self'"],
	// Components set `style` attributes (in server markup and on the client)
	"style-src-attr": ["'unsafe-inline'"],
	"img-src": ["'self'", "data:"],
	"object-src": ["'none'"],
	"base-uri": ["'self'"],
	"form-action": ["'self'"],
	"frame-ancestors": ["'self'"],
};

/** Directives that a `<meta>` policy can't have (browsers ignore them there). */
const HEADER_ONLY = new Set(["frame-ancestors", "report-uri", "report-to", "sandbox"]);

/** The directives Torpor adds nonces or hashes to. */
const INLINE_DIRECTIVES = ["script-src", "style-src"];

/** Fills in `site.csp`'s defaults, checking its directives. */
export function normalizeCsp(options: CspOptions | undefined): CspSettings | undefined {
	if (!options) return undefined;
	const directives = options.directives ?? DEFAULT_DIRECTIVES;
	for (const [name, values] of Object.entries(directives)) {
		if (!/^[a-z-]+$/.test(name)) {
			throw new Error(`site.csp has an invalid directive name, "${name}"`);
		}
		if (!Array.isArray(values) || values.some((v) => typeof v !== "string" || /[;,\n]/.test(v))) {
			throw new Error(`site.csp's "${name}" must be a list of sources, without ";" or ","`);
		}
	}
	const mode = options.mode ?? "nonce";
	if (mode !== "nonce" && mode !== "hash") {
		throw new Error(`site.csp.mode must be "nonce" or "hash", not "${String(mode)}"`);
	}
	return { directives, reportOnly: options.reportOnly ?? false, mode };
}

/** A random nonce for one response. */
export function createNonce(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	return btoa(String.fromCharCode(...bytes));
}

/**
 * The policy, with `sources` (`'nonce-...'` or `'sha256-...'`) added to
 * `script-src` and `style-src`. When one isn't set, it's made from
 * `default-src` (when that's set), since it would otherwise fall back to it.
 * One with `'unsafe-inline'` is left alone: a nonce or hash would switch that
 * off.
 */
export function cspPolicy(
	directives: Record<string, string[]>,
	sources: { script: string[]; style: string[] },
	forMeta = false,
): string {
	const result: Record<string, string[]> = { ...directives };
	for (const name of INLINE_DIRECTIVES) {
		const base = result[name] ?? result["default-src"];
		const added = name === "script-src" ? sources.script : sources.style;
		if (!base || base.includes("'unsafe-inline'") || added.length === 0) continue;
		result[name] = [...base, ...added];
	}
	return Object.entries(result)
		.filter(([name]) => !forMeta || !HEADER_ONLY.has(name))
		.map(([name, values]) => (values.length ? `${name} ${values.join(" ")}` : name))
		.join("; ");
}

/** The response header for a policy. */
export function cspHeaderName(csp: CspSettings): string {
	return csp.reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
}

/**
 * Adds a nonce to the `<script>`, `<style>` and stylesheet and module preload
 * `<link>` tags in trusted markup: the site template, and what Torpor writes
 * itself. Never page content, where it would let injected scripts run.
 */
export function addNonce(html: string, nonce: string): string {
	return html.replace(
		/<(script|style|link)\b([^>]*)>/gi,
		(tag, name: string, attributes: string) => {
			if (/\snonce\s*=/i.test(attributes)) return tag;
			if (
				name.toLowerCase() === "link" &&
				!/\srel\s*=\s*["']?(stylesheet|modulepreload)\b/i.test(attributes)
			) {
				return tag;
			}
			const selfClosing = attributes.endsWith("/");
			const rest = selfClosing ? attributes.slice(0, -1).trimEnd() : attributes;
			return `<${name}${rest} nonce="${nonce}"${selfClosing ? " /" : ""}>`;
		},
	);
}

/** The policy sources for a page's inline code, from `hashNonces`. */
export type CspHashes = { script: string[]; style: string[] };

/**
 * Swaps the nonce in a page for hashes: the nonce marks the tags Torpor
 * trusts (see `addNonce`), and each one's inline script or style is hashed
 * before the nonces are removed. Linked scripts and stylesheets can't be
 * hashed, and are allowed by the policy's sources (`'self'`) instead.
 */
export async function hashNonces(
	html: string,
	nonce: string,
): Promise<{ html: string; hashes: CspHashes }> {
	const hashes: CspHashes = { script: [], style: [] };
	const nonceAttribute = ` nonce="${nonce}"`;
	const pending: Promise<void>[] = [];
	const tagRegex = /<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
	for (const [, name, attributes, content] of html.matchAll(tagRegex)) {
		if (!attributes.includes(nonceAttribute) || !content) continue;
		if (/\ssrc\s*=/i.test(attributes)) continue;
		// Data blocks don't run, so they need no hash
		if (/\stype\s*=\s*["']?application\/json/i.test(attributes)) continue;
		const list = name.toLowerCase() === "script" ? hashes.script : hashes.style;
		pending.push(
			sha256(content).then((hash) => {
				const source = `'sha256-${hash}'`;
				if (!list.includes(source)) list.push(source);
			}),
		);
	}
	await Promise.all(pending);
	// Sorted, so an unchanged page has the same policy every time
	hashes.script.sort();
	hashes.style.sort();
	return { html: html.replaceAll(nonceAttribute, ""), hashes };
}

async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
	let binary = "";
	for (const byte of new Uint8Array(digest)) binary += String.fromCharCode(byte);
	return btoa(binary);
}

/**
 * A policy as a `<meta>` tag at the start of a page's head, without the
 * directives a `<meta>` policy can't have.
 */
export function addCspMeta(html: string, policy: string): string {
	const metaPolicy = policy
		.split(/;\s*/)
		.filter((directive) => !HEADER_ONLY.has(directive.split(" ")[0]))
		.join("; ")
		.replaceAll('"', "&quot;");
	const meta = `<meta http-equiv="Content-Security-Policy" content="${metaPolicy}">`;
	return html.replace(/<head\b[^>]*>/i, (head) => head + meta);
}
