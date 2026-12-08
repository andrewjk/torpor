import { createHash } from "node:crypto";
import { existsSync, promises as fs } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { Plugin } from "vite";

/** The formats images can be converted to. */
export type ImageFormat = "avif" | "webp" | "jpeg" | "png";

/**
 * Options for `images()`. Each can be overridden for one image in its import,
 * e.g. `./hero.jpg?w=400;800&format=avif;webp&quality=60&image`.
 */
export interface ImagesOptions {
	/**
	 * The widths to make, in pixels. Widths larger than the image are left
	 * out, and the image's own width is added when it's smaller than the
	 * largest. Defaults to 640, 960, 1280, 1920 and 2560
	 */
	widths?: number[];
	/**
	 * The modern formats to make, best first, alongside the original format
	 * (as a fallback for older browsers). Defaults to WebP. AVIF files are
	 * smaller still, but take much longer to make
	 */
	formats?: ImageFormat[];
	/** The quality to encode lossy formats at, from 1 to 100. Defaults to 80 */
	quality?: number;
	/**
	 * Where to keep the processed files between builds. Defaults to
	 * `node_modules/.cache/torpor-images` in the project root
	 */
	cacheDir?: string;
}

const DEFAULT_WIDTHS = [640, 960, 1280, 1920, 2560];

const MIME_TYPES: Record<string, string> = {
	avif: "image/avif",
	webp: "image/webp",
	jpeg: "image/jpeg",
	png: "image/png",
	gif: "image/gif",
	svg: "image/svg+xml",
};

const EXTENSIONS: Record<ImageFormat, string> = {
	avif: "avif",
	webp: "webp",
	jpeg: "jpg",
	png: "png",
};

/** The query flag that marks an import for processing. */
const IMAGE_QUERY = /[?&]image(?:&|$)/;

/**
 * A Vite plugin that processes images imported with `?image` at build time,
 * for the `<Image>` component in `@torpor/ui/Image`. Each image is resized to
 * several widths and converted to modern formats, and imports as an
 * `ImageData` object with its files, srcsets and size:
 *
 * ```ts
 * // vite.config.ts, or `site.vitePlugins` with @torpor/build
 * import { images } from "@torpor/ui/vite";
 *
 * plugins: [images()]
 * ```
 *
 * ```ts
 * import hero from "./hero.jpg?image";
 * ```
 *
 * The files are made with `sharp`, which must be installed. They're cached
 * between builds, and then imported like any other asset, so Vite serves them
 * in dev and hashes them into the build output.
 */
export default function images(options: ImagesOptions = {}): Plugin {
	let cacheDir = options.cacheDir ?? "";
	let root = process.cwd();

	return {
		name: "torpor-images",
		// Before Vite's asset plugin, which would otherwise load the image as
		// a plain url
		enforce: "pre",

		configResolved(config) {
			root = config.root;
			cacheDir = path.resolve(config.root, options.cacheDir ?? "node_modules/.cache/torpor-images");
		},

		async load(id) {
			const queryIndex = id.indexOf("?");
			if (queryIndex === -1) return;
			const query = id.slice(queryIndex);
			if (!IMAGE_QUERY.test(query)) return;

			const file = id.slice(0, queryIndex);
			this.addWatchFile(file);
			const params = new URLSearchParams(query.slice(1));
			return await imageModule(file, {
				widths: listParam(params.get("w"))?.map(Number) ?? options.widths,
				formats: (listParam(params.get("format")) as ImageFormat[] | undefined) ?? options.formats,
				quality: params.has("quality") ? Number(params.get("quality")) : options.quality,
				cacheDir,
				root,
			});
		},
	};
}

/**
 * Processes an image file and returns the code for its module: imports of
 * each processed file, and an `ImageData` default export.
 */
export async function imageModule(
	file: string,
	options: Required<Pick<ImagesOptions, "cacheDir">> & ImagesOptions & { root?: string },
): Promise<string> {
	const sharp = loadSharp(options.root ?? process.cwd());
	const input = await fs.readFile(file);
	const metadata = await sharp(input).metadata();
	const format: string = metadata.format ?? "";
	// EXIF orientations 5-8 are rotated a quarter turn, so the width and
	// height are swapped once the image is turned upright
	const turned = (metadata.orientation ?? 1) >= 5;
	const width = (turned ? metadata.height : metadata.width) ?? 0;
	const height = (turned ? metadata.width : metadata.height) ?? 0;

	// Vector and animated images are used as they are
	if (format === "svg" || format === "gif" || !(format in EXTENSIONS)) {
		return [
			`import src from ${JSON.stringify(file)};`,
			`export default ${dataCode("src", width, height, MIME_TYPES[format] ?? "", "", [])};`,
		].join("\n");
	}

	const fallback = format as ImageFormat;
	const widths = chooseWidths(width, options.widths ?? DEFAULT_WIDTHS);
	const formats = (options.formats ?? ["webp"]).filter((f) => f !== fallback);
	const quality = options.quality ?? 80;

	await fs.mkdir(options.cacheDir, { recursive: true });
	const hash = createHash("sha256").update(input).digest("hex").slice(0, 10);
	const name = path.basename(file, path.extname(file));

	const imports: string[] = [];
	const srcsets: Record<string, string[]> = {};
	for (const outFormat of [...formats, fallback]) {
		srcsets[outFormat] = [];
		for (const outWidth of widths) {
			const outFile = path.join(
				options.cacheDir,
				`${name}-${hash}-${outWidth}-q${quality}.${EXTENSIONS[outFormat]}`,
			);
			if (!existsSync(outFile)) {
				// Write to a temp file first, so an interrupted build doesn't
				// leave a broken file in the cache
				const temp = `${outFile}.${process.pid}.tmp`;
				await sharp(input)
					.rotate()
					.resize({ width: outWidth, withoutEnlargement: true })
					.toFormat(outFormat, { quality })
					.toFile(temp);
				await fs.rename(temp, outFile);
			}
			const variable = `i${imports.length}`;
			imports.push(`import ${variable} from ${JSON.stringify(outFile + "?no-inline")};`);
			srcsets[outFormat].push(`\${${variable}} ${outWidth}w`);
		}
	}

	const srcsetCode = (f: string) => "`" + srcsets[f].join(", ") + "`";
	const largest = `i${imports.length - 1}`;
	const sources = formats.map(
		(f) => `{ type: ${JSON.stringify(MIME_TYPES[f])}, srcset: ${srcsetCode(f)} }`,
	);
	return [
		...imports,
		`export default ${dataCode(largest, width, height, MIME_TYPES[fallback], srcsetCode(fallback), sources)};`,
	].join("\n");
}

/**
 * The widths to make for an image: the configured widths that fit, plus the
 * image's own width when it's smaller than the largest (so the biggest file
 * is as sharp as the original allows).
 */
export function chooseWidths(imageWidth: number, widths: number[]): number[] {
	const max = Math.max(...widths);
	const chosen = new Set(widths.filter((w) => w > 0 && w <= imageWidth));
	chosen.add(Math.min(imageWidth, max));
	return [...chosen].sort((a, b) => a - b);
}

function dataCode(
	src: string,
	width: number,
	height: number,
	type: string,
	srcset: string,
	sources: string[],
): string {
	return (
		`{ src: ${src}, width: ${width}, height: ${height}, type: ${JSON.stringify(type)}, ` +
		`srcset: ${srcset || '""'}, sources: [${sources.join(", ")}] }`
	);
}

function listParam(value: string | null): string[] | undefined {
	if (!value) return undefined;
	return value.split(/[;,]/).filter(Boolean);
}

/**
 * Loads sharp from the project, or failing that from beside this plugin. It's
 * required rather than imported: in dev, this plugin can be loaded through a
 * Vite module runner (with the site config), which handles a dynamic
 * `import()` and may have been closed by the time an image is processed.
 */
function loadSharp(root: string): typeof import("sharp").default {
	let lastError: unknown;
	for (const base of [path.join(root, "package.json"), import.meta.url]) {
		try {
			return createRequire(base)("sharp") as typeof import("sharp").default;
		} catch (error) {
			lastError = error;
		}
	}
	throw new Error(
		"Processing `?image` imports needs the `sharp` package. Install it with `npm install -D sharp`.",
		{ cause: lastError },
	);
}
