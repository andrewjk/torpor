/**
 * A set of image files in one format, for a `<source>` in a `<picture>`.
 */
export interface ImageSource {
	/** The MIME type of the files, e.g. `image/avif` */
	type: string;
	/** The files and their widths, e.g. `hero-640.avif 640w, hero-1280.avif 1280w` */
	srcset: string;
}

/**
 * An image processed at build time, imported with `?image` (see `images()`
 * from `@torpor/ui/vite`).
 */
export interface ImageData {
	/** The largest file in the fallback format */
	src: string;
	/** The width of the image, in pixels */
	width: number;
	/** The height of the image, in pixels */
	height: number;
	/** The MIME type of the fallback files, e.g. `image/jpeg` */
	type: string;
	/** The fallback files and their widths */
	srcset: string;
	/** The files in other formats, best first, e.g. AVIF then WebP */
	sources: ImageSource[];
}

/**
 * Builds the url of an image at a width, for images resized by a service
 * (e.g. Cloudflare Images, Imgix or a CMS) rather than at build time.
 */
export type ImageLoader = (
	src: string,
	options: {
		/** The width to resize the image to, in pixels */
		width: number;
		/** The quality to encode the image at, from 1 to 100 */
		quality?: number;
	},
) => string;
