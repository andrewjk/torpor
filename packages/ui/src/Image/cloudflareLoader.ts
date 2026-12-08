import type { ImageLoader } from "./ImageTypes";

/**
 * Makes a loader for images resized by Cloudflare (Images transformations,
 * formerly Image Resizing), which must be turned on for the zone. Each url
 * becomes `/cdn-cgi/image/width=…,quality=…,format=auto/<src>`, and Cloudflare
 * picks the best format for the browser.
 *
 * ```
 * <Image src="/uploads/hero.jpg" alt="…" loader={cloudflareLoader()} />
 * ```
 *
 * @param options.origin The zone to resize through, e.g.
 * `https://images.example.com`, when it isn't the site's own
 * @param options.quality The default quality, from 1 to 100
 */
export default function cloudflareLoader(
	options: { origin?: string; quality?: number } = {},
): ImageLoader {
	const origin = (options.origin ?? "").replace(/\/+$/, "");
	return (src, { width, quality }) => {
		const params = [`width=${width}`];
		const q = quality ?? options.quality;
		if (q !== undefined) params.push(`quality=${q}`);
		params.push("format=auto");
		// A path is relative to the zone, without its leading slash; a full url
		// is kept as it is
		const path = /^https?:\/\//.test(src) ? src : src.replace(/^\/+/, "");
		return `${origin}/cdn-cgi/image/${params.join(",")}/${path}`;
	};
}
