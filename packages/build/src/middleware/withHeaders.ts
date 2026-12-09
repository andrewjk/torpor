/**
 * A copy of a response whose headers can be changed (a response's own may
 * be immutable, e.g. from `fetch` or `Response.redirect`), with `change`
 * applied to them.
 */
export default function withHeaders(
	response: Response,
	change: (headers: Headers) => void,
): Response {
	const copy = new Response(response.body, response);
	change(copy.headers);
	return copy;
}

/** Adds a value to a response's `Vary` header, if it isn't there. */
export function addVary(headers: Headers, value: string): void {
	const vary = headers.get("Vary");
	if (!vary) {
		headers.set("Vary", value);
	} else if (
		vary !== "*" &&
		!vary
			.toLowerCase()
			.split(/\s*,\s*/)
			.includes(value.toLowerCase())
	) {
		headers.set("Vary", `${vary}, ${value}`);
	}
}
