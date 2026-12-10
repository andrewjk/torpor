import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { type InlineConfig, build } from "vite";
import { normalizeBasePath } from "../site/basePath.ts";
import type Site from "../site/Site";
import prepareTemplate from "./prepareTemplate.ts";

// Helpers for adapters that turn the build output into a platform's own
// layout (e.g. Vercel and Netlify), run from their `postbuild`

/**
 * The site's HTML template, from the built `site.html`, ready for the server
 * entry's `load` to splice pages into. `undefined` for an endpoints-only site,
 * which has no site.html.
 */
export async function readTemplate(site: Site): Promise<string | undefined> {
	const clientFolder = path.join(site.outputFolder, "client");
	const siteHtml = path.join(clientFolder, "site.html");
	if (!existsSync(siteHtml)) return undefined;
	const clientScript = (await fs.readdir(path.join(clientFolder, "assets"))).find((f) =>
		f.startsWith("clientEntry-"),
	);
	if (!clientScript) {
		throw new Error("clientEntry.js not found");
	}
	const base = normalizeBasePath(site.basePath);
	return prepareTemplate(await fs.readFile(siteHtml, "utf-8"), `${base}/assets/${clientScript}`);
}

/** Client-output entries that aren't served. */
const SKIP_CLIENT_ROOT = new Set(["site.html", ".vite", ".DS_Store"]);

/**
 * Copies the files the client build wrote (the hashed `assets/`, public
 * files, prerendered pages and their data, `sitemap.xml`) into a folder that
 * a platform serves as static files, under the site's base path, where pages
 * link to them. Returns the paths of the prerendered pages (`index.html`
 * files), relative to the folder, e.g. `about/index.html`.
 */
export async function copyClientOutput(site: Site, staticFolder: string): Promise<string[]> {
	const clientFolder = path.join(site.outputFolder, "client");
	const base = normalizeBasePath(site.basePath);
	const pages: string[] = [];
	await copyDir(clientFolder, path.join(staticFolder, base), SKIP_CLIENT_ROOT, (file) => {
		if (path.basename(file) === "index.html") {
			pages.push(path.posix.join(base.replace(/^\//, ""), file.split(path.sep).join("/")));
		}
	});
	return pages;
}

async function copyDir(
	from: string,
	to: string,
	skip: Set<string>,
	copied: (relative: string) => void,
	relative = "",
): Promise<void> {
	await fs.mkdir(to, { recursive: true });
	for (const entry of await fs.readdir(from, { withFileTypes: true })) {
		if (skip.has(entry.name)) continue;
		const src = path.join(from, entry.name);
		const dest = path.join(to, entry.name);
		const rel = path.join(relative, entry.name);
		if (entry.isDirectory()) {
			await copyDir(src, dest, new Set([".DS_Store"]), copied, rel);
		} else {
			await fs.copyFile(src, dest);
			copied(rel);
		}
	}
}

export interface BundleServerOptions {
	/**
	 * The source of the bundle's entry module. It can import the built server
	 * entry from `"torpor:server"`, which exports `Server`, `load`,
	 * `runSchedule` and `scheduleCrons`, and `"torpor:template"` for the site's template.
	 */
	entry: string;
	/** The file to write, e.g. `.vercel/output/functions/index.func/index.mjs`. */
	outFile: string;
}

/**
 * Bundles the built server, with everything it imports, into one ES module
 * for a Node serverless platform, so that the function needs no
 * `node_modules` of its own. (Packages with native code, like an SQLite
 * driver, can't be bundled, and won't work there.)
 */
export async function bundleServer(site: Site, options: BundleServerOptions): Promise<void> {
	const serverEntry = path.join(site.outputFolder, "server", "serverEntry.js");
	const template = await readTemplate(site);
	// The entry is written to a file, beside the server build
	const entryFile = path.join(site.outputFolder, "server", "_function.mjs");
	await fs.writeFile(entryFile, options.entry);

	const config: InlineConfig = structuredClone(site.viteConfig ?? {});
	config.configFile = false;
	config.logLevel ??= "warn";
	config.plugins = [
		{
			name: "torpor:function",
			enforce: "pre",
			resolveId(id) {
				if (id === "torpor:server") return serverEntry;
				if (id === "torpor:template") return "\0torpor:template";
			},
			load(id) {
				if (id === "\0torpor:template") {
					return `export default ${template === undefined ? "undefined" : JSON.stringify(template)};`;
				}
			},
		},
	];
	config.ssr = { ...config.ssr, noExternal: true, target: "node" };
	config.build = {
		...config.build,
		ssr: entryFile,
		outDir: path.dirname(options.outFile),
		emptyOutDir: false,
		minify: false,
		copyPublicDir: false,
		rollupOptions: {
			output: {
				format: "es",
				entryFileNames: path.basename(options.outFile),
				codeSplitting: false,
			},
		},
	};
	try {
		await build(config);
	} finally {
		await fs.rm(entryFile, { force: true });
	}
}
