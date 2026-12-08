import { type CspSettings, addCspMeta, cspHeaderName, cspPolicy, hashNonces } from "../site/csp.ts";

/**
 * Gives a prerendered page its policy in a `<meta>` tag: a static file is
 * the same for every visitor, so a nonce in it would be known in advance (and
 * a static host can't send headers). A page rendered with a nonce has it
 * swapped for hashes; one rendered with hashes (`mode: "hash"`) keeps its
 * header's policy.
 *
 * Report-only policies can't be set by a `<meta>` tag, so a prerendered page
 * has none.
 */
export default async function prerenderCsp(
	html: string,
	response: Response,
	csp: CspSettings,
): Promise<string> {
	const header = response.headers.get(cspHeaderName(csp));
	if (!header) return html;
	const nonce = /'nonce-([^']+)'/.exec(header)?.[1];
	let policy = header;
	if (nonce) {
		const hashed = await hashNonces(html, nonce);
		html = hashed.html;
		policy = cspPolicy(csp.directives, hashed.hashes);
	}
	return csp.reportOnly ? html : addCspMeta(html, policy);
}
