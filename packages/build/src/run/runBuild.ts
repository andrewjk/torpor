import torpor from "@torpor/vite";
import { configDotenv } from "dotenv";
import { existsSync, promises as fs, readFileSync } from "node:fs";
import path from "node:path";
import { build, defineConfig, type AliasOptions } from "vite";
import Site from "../site/Site";
import { checkApiCalls, checkRoutes, reportRouteIssues } from "../site/checkRoutes";
import { checkLayoutSlots } from "../site/checkLayoutSlots";
import { normalizeBasePath } from "../site/basePath.ts";
import configForServer from "./configForServer";
import manifest from "../site/manifest.ts";
import { isServerFileName, isServerRoute } from "../site/serverOnly";
import isServerPage from "../site/serverPages";
import tsconfigAliases, { type AliasEntry } from "../utils/tsconfigAliases";
import { addTorporPackageConfig } from "../utils/torporPackages";
import { siteEntryPaths } from "../utils/entryPaths";
import clientPreloads, { type ViteManifestChunk } from "./clientPreloads";
import pageSizes, { formatPageSizes, overBudget } from "./pageSizes";
import runPrerender from "./runPrerender";
import serverImportGuard from "./serverImportGuard";

// TODO: Don't cache index.html in dev?
// TODO: Don't reload layouts during client routing
// TODO: Call the correct +page and +server routes when in the same folder

export default async function runBuild(site: Site): Promise<void> {
	// Load environment variables from a `.env` file, with defaults if not
	// set -- prerendering goes through the full load pipeline, so route
	// `load` functions can hit the database at build time
	configDotenv();

	// Check route type annotations and makeApi calls against the routes
	// derived from file locations, and check that layouts render their slot;
	// errors fail the build before anything is written
	let errorCount = reportRouteIssues(checkRoutes(site));
	errorCount += reportRouteIssues(checkApiCalls(site));
	errorCount += reportRouteIssues(checkLayoutSlots(site));
	if (errorCount > 0) {
		throw new Error(
			`Route type check failed with ${errorCount} error${errorCount === 1 ? "" : "s"} (see above)`,
		);
	}

	// Delete the output folder if it exists
	const distFolder = site.outputFolder;
	if (existsSync(distFolder)) {
		await fs.rm(distFolder, { recursive: true });
	}
	const clientFolder = path.join(distFolder, "client");
	const serverFolder = path.join(distFolder, "server");

	// HOOK: Prebuild
	if (site.adapter.prebuild) {
		await site.adapter.prebuild(site);
	}

	// TODO: From a setting
	// An endpoints-only site has no site.html, so everything template-related
	// is optional
	const siteHtml = path.resolve(site.root, "src/site.html");
	const hasSiteHtml = existsSync(siteHtml);

	// Production always bundles the compiled entry files from the installed
	// package, so builds don't depend on (unshipped) framework sources
	const entries = siteEntryPaths(site.root, false);
	const clientScript = entries.clientEntry;
	const serverScript = entries.serverEntry;

	// Build the client assets, including site.html and the route files
	// EXCLUDING anything with `server.js` in the name
	const clientConfig = structuredClone(site.viteConfig ?? {});
	// Resolve tsconfig path aliases (e.g. `@/*`). Previously provided by the
	// default `vite-tsconfig-paths` plugin on Site; vite-plus handles it inline
	// for the client, but hardcodes tsconfigPaths:false on the SSR
	// externalization path, so mirror tsconfig `compilerOptions.paths` as Vite
	// `resolve.alias` to resolve them during transform for both client and SSR
	clientConfig.resolve ??= {};
	clientConfig.resolve.tsconfigPaths ??= true;
	clientConfig.resolve.alias = [
		...asAliasArray(clientConfig.resolve.alias),
		...tsconfigAliases(site.root),
	];
	// The client build's resolved root, which its manifest's keys are
	// relative to
	let clientRoot = site.root;
	clientConfig.plugins = [
		serverImportGuard(site),
		manifest(site),
		torpor(),
		...site.vitePlugins,
		{
			name: "torpor-client-root",
			configResolved(config) {
				clientRoot = config.root;
			},
		},
	];
	clientConfig.build ??= {};
	clientConfig.build.outDir = clientFolder;
	// The client's own asset URLs -- the stylesheets and chunks Vite's
	// preload helper loads on client navigation, and `url()`s in CSS -- carry
	// the base path. The server rewrites the URLs in rendered HTML itself
	// (see rewriteBaseInHtml), and leaves ones that already have the base
	// alone
	const base = normalizeBasePath(site.basePath);
	if (base) {
		clientConfig.base ??= base + "/";
	}
	// Root-level host files (robots.txt, favicon.ico, .well-known/*, etc) in
	// src/public are copied verbatim into the client output root, and served
	// from the same folder by the dev server
	const publicDir = path.resolve(site.root, "src/public");
	if (existsSync(publicDir)) {
		clientConfig.publicDir = publicDir;
	}
	clientConfig.build.rollupOptions ??= {};
	clientConfig.build.rollupOptions.input = [
		...(hasSiteHtml ? [siteHtml] : []),
		clientScript,
		...site.routes
			.filter((r) => r.file && !isServerRoute(r))
			.map((r) => path.resolve(site.root, r.file!)),
		...site.inputs.filter((f) => !isServerFileName(f)),
	];
	clientConfig.build.ssrManifest = true;
	// The build manifest says which chunks each route needs, so pages can
	// preload them (see clientPreloads)
	clientConfig.build.manifest ??= true;
	await build(defineConfig(clientConfig));

	const manifestFile = path.join(
		clientFolder,
		typeof clientConfig.build.manifest === "string"
			? clientConfig.build.manifest
			: ".vite/manifest.json",
	);
	const preloads = existsSync(manifestFile)
		? clientPreloads(
				JSON.parse(await fs.readFile(manifestFile, "utf-8")) as Record<string, ViteManifestChunk>,
				clientRoot,
				site.routes
					.filter((r) => r.file && !isServerRoute(r))
					.map((r) => ({
						path: r.path,
						file: path.resolve(site.root, r.file!),
						serverPage: isServerPage(site.root, r),
					})),
				(file) => readFileSync(path.join(clientFolder, file), "utf-8"),
			)
		: undefined;

	// Build the server assets, including the server entry script and the route
	// files
	const serverConfig = structuredClone(site.viteConfig ?? {});
	// Resolve tsconfig path aliases (e.g. `@/*`), as above
	serverConfig.resolve ??= {};
	serverConfig.resolve.tsconfigPaths ??= true;
	serverConfig.resolve.alias = [
		...asAliasArray(serverConfig.resolve.alias),
		...tsconfigAliases(site.root),
	];
	// Report how much JavaScript the pages load, and check the budget, before
	// spending time on the server build
	if (preloads) {
		const pages = pageSizes(preloads, site.routes, clientFolder);
		const report = formatPageSizes(pages, site.budgets);
		const over = overBudget(pages, site.budgets);
		if (over.length > 0) {
			console.warn(report);
			if (site.budgets?.fail) {
				throw new Error(
					`${over.length} page${over.length === 1 ? " is" : "s are"} over the JavaScript budget (see above)`,
				);
			}
		} else if (report) {
			console.log(report);
		}
	}

	serverConfig.plugins = [
		configForServer(site),
		manifest(site, true, false, preloads),
		torpor(),
		...site.vitePlugins,
	];
	serverConfig.build ??= {};
	serverConfig.build.outDir = serverFolder;
	// Bundle packages that ship `.torp` files into the server build, as they
	// need the torpor compiler (Node/workerd can't load them externalized)
	addTorporPackageConfig(site.root, serverConfig);
	serverConfig.build.rollupOptions ??= {};
	serverConfig.build.rollupOptions.input = [
		serverScript,
		...site.routes.filter((r) => r.file).map((r) => path.resolve(site.root, r.file!)),
		...site.inputs,
	];
	serverConfig.build.ssr = serverScript;
	await build(defineConfig(serverConfig));

	// Move the site.html file into /client
	// HACK: Should do this in Rollup if possible?
	if (hasSiteHtml) {
		await fs.rename(
			path.join(clientFolder, "src", "site.html"),
			path.join(clientFolder, "site.html"),
		);
		await fs.rm(path.join(clientFolder, "src"), { recursive: true });
	}

	// Prerender routes marked with `prerender` -- including everything
	// inherited from layouts and site.prerender -- to static HTML files in
	// the client output, plus the error page as 404.html. Any static host
	// can then serve dist/client directly
	const result = await runPrerender(site);
	const prerendered = result.prerendered.length;
	if (prerendered > 0) {
		console.log(`[torpor] Prerendered ${prerendered} route${prerendered === 1 ? "" : "s"}`);
	}

	// HOOK: Postbuild
	if (site.adapter.postbuild) {
		await site.adapter.postbuild(site, result);
	}
}

function asAliasArray(alias: AliasOptions | undefined): AliasEntry[] {
	// Normalize an existing `resolve.alias` value (array | object | undefined)
	// into an array so we can concatenate our tsconfig-derived aliases.
	if (!alias) return [];
	if (Array.isArray(alias)) return alias;
	return Object.entries(alias).map(([find, replacement]) => ({ find, replacement }));
}
