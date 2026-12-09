const encoder = new TextEncoder();

/**
 * Whether two strings are equal, in a time that doesn't depend on where
 * they differ (comparing their SHA-256 digests), for secrets.
 */
export default async function safeEqual(a: string, b: string): Promise<boolean> {
	const [x, y] = await Promise.all([
		crypto.subtle.digest("SHA-256", encoder.encode(a)),
		crypto.subtle.digest("SHA-256", encoder.encode(b)),
	]);
	const xs = new Uint8Array(x);
	const ys = new Uint8Array(y);
	let diff = 0;
	for (let i = 0; i < xs.length; i++) diff |= xs[i] ^ ys[i];
	return diff === 0;
}
