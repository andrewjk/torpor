import { type Template, build, compileErrorUrl, parse } from "@torpor/view/compile";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { type Plugin, transformWithOxc } from "vite";
import type Options from "./types";
import {
	WORKER_HOST_QUERY,
	WORKER_RAW_QUERY,
	isWorkerModule,
	workerClientCode,
	workerExportNames,
	workerHostCode,
} from "./workerModules";

/**
 * The scoped-style registry: `<hash>.css` -> CSS text. Populated as a side
 * effect of transforming a `.torp`, but `load` can also rebuild an entry from
 * source (see rebuildStyle) so that a request arriving in a fresh module graph
 * -- e.g. after Vite's optimizer invalidates everything and reloads -- is
 * still served instead of 404ing.
 */
const styles = new Map<string, string>();

/**
 * Scoped-style hashes that were looked up but not found in any source, so a
 * genuinely missing style isn't re-scanned on every request.
 */
const missing = new Set<string>();

/**
 * Compile warnings already printed, keyed by file + message, so a warning
 * shows once instead of on every recompile.
 */
const warnedTransforms = new Set<string>();

/**
 * The Vite plugin that compiles Torpor `.torp` components (and their scoped
 * styles). It's also a Rollup / Rolldown plugin, apart from its Vite-only
 * config hooks.
 */
export default function torpor(options?: Options): Plugin {
	return torporPlugin(options, false, new Set());
}

/**
 * Creates the plugin, for the page's build or a worker module's worker.
 *
 * @param options The plugin's options
 * @param workerSide Whether this is the plugin for a worker module's worker,
 * whose entry imports the module itself
 * @param workerModules The worker modules the page imports (shared between the
 * page's plugin and its workers' plugins): in a build, Vite gives a worker's
 * entry without the query that it was started with, so a worker module is only
 * made a worker's entry when the page imported it, and a `.worker.ts` file that
 * the app starts itself (`new Worker(new URL("./my.worker.ts", ...))`) is left
 * alone
 */
function torporPlugin(
	options: Options | undefined,
	workerSide: boolean,
	workerModules: Set<string>,
): Plugin {
	// Whether Vite's dev server is running with HMR (set in configResolved)
	let viteHmr = false;
	// Whether this is a Vite build, which compile errors fail rather than
	// being shown in the page (set in configResolved)
	let viteBuild = false;
	// The project root, which server components' source paths are relative
	// to (set in configResolved under Vite)
	let root = process.cwd();
	return {
		name: "torpor",
		enforce: "pre",
		configResolved(config) {
			root = config.root;
			// (Not under Vitest, which serves modules too, but without HMR)
			viteHmr = config.command === "serve" && config.mode !== "test" && config.server.hmr !== false;
			viteBuild = config.command === "build";
		},
		config(config) {
			// Worker modules' workers are built separately, with the plugins in
			// `worker.plugins`, so add the plugin there too
			if (!workerSide) {
				const worker = (config.worker ??= {});
				const userPlugins = worker.plugins;
				worker.plugins = () => [
					...(userPlugins?.() ?? []),
					torporPlugin(options, true, workerModules),
				];
			}
			// `resolveId` below rewrites the client `@torpor/view` entry to the
			// server runtime for shared `.ts`/`.js` helpers shipped by torpor
			// packages (e.g. @torpor/ui's createItemGroup). That rewrite only
			// runs for modules Vite resolves; an SSR-externalized `@torpor/view`
			// bypasses the plugin pipeline and the helper keeps the client
			// primitives, throwing "$cache must be used in a getter". Inline the
			// runtime so the rewrite can run. (Torpor's own site doesn't need
			// this only because it links @torpor/view as a workspace package,
			// which Vite inlines for SSR already.)
			const ssr = (config.ssr ??= {});
			const noExternal = ssr.noExternal;
			if (noExternal === undefined) {
				ssr.noExternal = ["@torpor/view"];
			} else if (noExternal !== true) {
				ssr.noExternal = [
					...(Array.isArray(noExternal) ? noExternal : [noExternal]),
					"@torpor/view",
				];
			}
		},
		resolveId(id, importer, resolveOptions) {
			// On the server, resolve the main `@torpor/view` entry to the server
			// runtime, so shared `.ts`/`.js` helpers (e.g. @torpor/ui's compiled
			// modules) use `$serverCache`/`$serverWatch`/`$serverRun` instead of
			// the client primitives. The `.torp` compiler already emits
			// `@torpor/view/ssr` directly; this covers plain modules it doesn't
			// touch. Only the exact specifier is rewritten (`/ssr`, `/dev` etc.
			// are left alone).
			//
			if (id === "@torpor/view" && (resolveOptions as { ssr?: boolean } | undefined)?.ssr) {
				return (
					this as unknown as {
						resolve(
							source: string,
							importer?: string,
							options?: Record<string, unknown>,
						): Promise<{ id: string } | null>;
					}
				).resolve("@torpor/view/ssr", importer, {
					skipSelf: true,
					...resolveOptions,
				});
			}
			if (styles.has(id)) {
				return id;
			}
			// A request for a scoped style we haven't compiled this session: recover
			// its CSS from the source file instead of letting Vite 404 it
			if (SCOPED_CSS_RE.test(id) && rebuildStyle(id, options)) {
				return id;
			}
			return undefined;
		},
		load(id) {
			if (styles.has(id)) {
				return styles.get(id);
			}
			if (SCOPED_CSS_RE.test(id) && rebuildStyle(id, options)) {
				return styles.get(id);
			}
			return undefined;
		},
		transform(code: string, id: string, viteOptions?: { ssr?: boolean; dev?: boolean }) {
			if (isWorkerModule(cleanId(id))) {
				return transformWorkerModule(
					code,
					id,
					viteOptions?.ssr === true,
					workerSide,
					workerModules,
				);
			}
			if (!shouldTransform(id)) {
				return undefined;
			}
			// Copy the factory options instead of mutating them, so that the
			// per-request dev/server overrides below don't stick around and
			// surprise the next request
			let transformOptions: Options = { ...options };

			// We may be in dev mode
			if (viteOptions && viteOptions.dev !== undefined) {
				transformOptions.dev = viteOptions.dev;
			}

			// An explicit `?client` query on the import overrides everything else
			// -- e.g. importing `Component.torp?client` in a test run compiles the
			// component for the client, so that it can be mounted, while other
			// components stay SSR-compiled
			const override = getOverride(getQuery(id));
			if (override === "client") {
				transformOptions.server = false;
			} else {
				// Vite can override user server options
				if (viteOptions && viteOptions.ssr !== undefined) {
					transformOptions.server = viteOptions.ssr;
				}

				// But when testing we always generate for the server
				if (transformOptions.test) {
					transformOptions.server = true;
				}
			}

			// A plain-JS module with an override query (a re-export barrel from a
			// torpor package) doesn't get compiled as a component; it only needs
			// the query passed on to the `.torp` files it imports
			if (!/\.torp([?#]|$)/.test(id)) {
				if (!transformOptions.test || !override) {
					return undefined;
				}
				const rewritten = propagateOverride(code, override, path.dirname(cleanId(id)));
				return rewritten === code ? undefined : { code: rewritten, map: null };
			}

			// Try to parse the code
			let parsed = parse(code);
			if (parsed.ok && parsed.template) {
				// Transform for server or client, with hot reloading for the
				// client under Vite's dev server
				const hmr =
					viteHmr && options?.hmr !== false && !transformOptions.server && !transformOptions.test;
				return transform(parsed.template, id, transformOptions, override, hmr, root);
			} else {
				// Show an error component
				let name = id
					.split(/[\\/]/)
					.at(-1)!
					.replace(/\.torp.*$/, "");
				let errorMessages = parsed.errors.map(
					(e) => `${e.startLine + 1},${e.startChar}: ${e.message} [${e.code}]`,
				);
				// A build fails, rather than shipping the error component to
				// users (the dev server shows it in the page instead)
				if (viteBuild) {
					throw new Error(
						`${parsed.errors.length === 1 ? "Error" : "Errors"} in ${cleanId(id)}:\n` +
							parsed.errors
								.map((e, i) => `${errorMessages[i]}\n  See ${compileErrorUrl(e.code)}`)
								.join("\n"),
					);
				}
				console.log(`\nERRORS: ${id}\n======\n${errorMessages.join("\n")}`);
				let errorCode = `
export default function Error() {
	@render {
		<div style="background-color: #222; color: #f44"; font-size: 15px; line-height: 1.5;">
			<p style="margin: 0; padding: 0;">
				<strong>Error${parsed.errors.length === 1 ? "" : "s"} in ${name}:</strong>
			</p>
			<ul style="margin: 0; padding: 0 20px">
				${parsed.errors
					.map(
						(e, i) =>
							`<li>${errorMessages[i].replace(`[${e.code}]`, `[<a href="${compileErrorUrl(e.code)}" style="color: inherit">${e.code}</a>]`)}</li>`,
					)
					.join("\n")}
			</ul>
		</div>
	}
}`;
				let errorParsed = parse(errorCode);
				if (errorParsed.ok && errorParsed.template) {
					return transform(errorParsed.template, id, transformOptions, override);
				}
				// This should never be reached, but just in case...
				throw new Error(`Parse failed for ${id}, ${errorMessages.join("\n")}`);
			}
		},
	};
}

/**
 * Transforms a worker module (a `.worker.ts` file): the page imports a module
 * that sends calls to its worker, and the worker's entry runs them. On the
 * server, and when it's imported as itself, it's left as is.
 */
function transformWorkerModule(
	code: string,
	id: string,
	ssr: boolean,
	workerSide: boolean,
	workerModules: Set<string>,
): { code: string; map: null } | undefined {
	const file = cleanId(id);
	const query = getQuery(id);
	if (query?.has(WORKER_RAW_QUERY)) {
		return undefined;
	}
	// The worker's entry: started with a query in dev, and without one in a
	// build (where the plugin for the worker's bundle sees it)
	if (query?.has(WORKER_HOST_QUERY) || (workerSide && !query && workerModules.has(file))) {
		return { code: workerHostCode(file), map: null };
	}
	// Run in-process on the server, and leave other uses (`?raw`, or a worker
	// the app starts itself) alone
	if (ssr || workerSide || query) {
		return undefined;
	}
	const names = workerExportNames(code, file);
	workerModules.add(file);
	return { code: workerClientCode(file, names), map: null };
}

/**
 * Whether a module is compiled by the plugin: `.torp` files, and the plain-JS
 * modules imported with a `?client` query.
 */
export function shouldTransform(id: string): boolean {
	// Vite turns `?raw`, `?url` etc. imports into modules of their own
	// (e.g. a `.torp` file's source as a string), which aren't components
	const query = getQuery(id);
	if (isAssetQuery(query)) {
		return false;
	}
	// Check for *.torp files (with or without a query)
	if (/\.torp([?#]|$)/.test(id)) {
		return true;
	}
	// Also plain-JS modules that are imported with a `?client` query --
	// re-export barrels from torpor packages (e.g. the `index.js` files
	// that `@torpor/ui/*` resolves to), which need to pass the query on
	// to the `.torp` files they re-export
	if (query?.has("client")) {
		return /\.(js|mjs|cjs|ts|mts|cts|jsx|tsx)$/.test(cleanId(id));
	}
	return false;
}

/**
 * Gets the query string of a module id (e.g. `client` for `Foo.torp?client`)
 */
function getQuery(id: string): URLSearchParams | undefined {
	const queryStart = id.lastIndexOf("?");
	if (queryStart === -1) {
		return undefined;
	}
	return new URLSearchParams(id.substring(queryStart + 1));
}

/** Vite's queries that load a file as something other than a module, e.g. `?raw`. */
const ASSET_QUERIES = ["raw", "url", "inline", "worker", "sharedworker"];

/**
 * Whether a module id's query loads it as an asset (e.g. `Foo.torp?raw`, its
 * source as a string) rather than as a component
 */
function isAssetQuery(query: URLSearchParams | undefined): boolean {
	return !!query && ASSET_QUERIES.some((name) => query.has(name));
}

/**
 * Gets the `?client` override from a module id's query, if any
 */
function getOverride(query: URLSearchParams | undefined): "client" | undefined {
	if (query?.has("client")) {
		return "client";
	}
	return undefined;
}

/**
 * Gets the id without its query string (e.g. `Foo.torp` for `Foo.torp?client`)
 */
function cleanId(id: string): string {
	return id.replace(/[?#].*$/, "");
}

/**
 * Matches a scoped-style virtual module id (e.g. `/@id/1bapgxs.css`).
 */
const SCOPED_CSS_RE = /(?:^|\/)([a-z0-9]+)\.css$/;

/**
 * Populates the style registry from disk for `id`, returning whether the
 * entry is now present. This makes the CSS loadable even when the owning
 * `.torp` was compiled in an earlier module graph (whose transform side
 * effects are gone). It mirrors how vite-plugin-svelte's virtual-CSS `load`
 * re-derives content rather than trusting a transform-populated cache.
 */
function rebuildStyle(id: string, options: Options | undefined): boolean {
	const hash = id.match(SCOPED_CSS_RE)?.[1];
	if (hash === undefined) {
		return false;
	}
	if (missing.has(hash)) {
		return false;
	}
	// The project's own components are the common case, so look there first and
	// only fall back to installed torpor packages if the hash isn't found
	const found = findStyleIn([...projectTorpRoots(), ...packageTorpRoots()], hash, options);
	if (!found) {
		missing.add(hash);
	}
	return found;
}

/**
 * Searches each root in turn for the `.torp` whose `@style` block hashes to
 * `hash`, registering it when found. Stops at the first hit, so the (rarer)
 * package scan only runs when the app source doesn't own the style.
 */
function findStyleIn(roots: string[], hash: string, options: Options | undefined): boolean {
	for (const root of roots) {
		for (const file of torpFilesUnder(root)) {
			try {
				const template = parse(readFileSync(file, "utf8"));
				if (!template.ok || !template.template) {
					continue;
				}
				const built = build(template.template, { ...options, server: false });
				if (!built.styles) {
					continue;
				}
				for (const style of built.styles) {
					if (style.hash === hash) {
						styles.set(style.hash + ".css", style.style);
						return true;
					}
				}
			} catch {
				// A broken component is reported when it's actually rendered
			}
		}
	}
	return false;
}

/** The site's own source, walked as one root (excluding `node_modules`). */
function projectTorpRoots(): string[] {
	return [process.cwd()];
}

/**
 * The `dist` folders of installed torpor packages, where their `.torp` files
 * ship (e.g. `@torpor/ui`). Read from the site's `node_modules` links rather
 * than walking the whole store, which can be huge.
 */
function packageTorpRoots(): string[] {
	const roots: string[] = [];
	const torporScope = path.join(process.cwd(), "node_modules", "@torpor");
	let entries;
	try {
		entries = readdirSync(torporScope, { withFileTypes: true });
	} catch {
		return roots;
	}
	for (const entry of entries) {
		const dist = path.join(torporScope, entry.name, "dist");
		if (existsSync(dist)) {
			roots.push(dist);
		}
	}
	return roots;
}

/**
 * Every `.torp` file under `folder`, recursing but skipping `.git` and
 * `node_modules` (package roots are supplied separately by packageTorpRoots).
 */
function torpFilesUnder(folder: string): string[] {
	const files: string[] = [];
	const stack = [folder];
	while (stack.length > 0) {
		const dir = stack.pop()!;
		let entries;
		try {
			entries = readdirSync(dir, { withFileTypes: true });
		} catch {
			continue;
		}
		for (const entry of entries) {
			if (entry.name === ".git" || entry.name === "node_modules") {
				continue;
			}
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				stack.push(full);
			} else if (entry.isFile() && entry.name.endsWith(".torp")) {
				files.push(full);
			}
		}
	}
	return files;
}

function transform(
	template: Template,
	id: string,
	options?: Options,
	override?: "client",
	hmr = false,
	root = process.cwd(),
) {
	// Hot reloading needs every component to have a name to rebind
	hmr &&= template.components.every((c) => !!c.name);
	const built = build(template, { ...options, hmr });
	let transformed = built.code;

	// Non-fatal diagnostics (e.g. a plain `let` initialized from $props read
	// from markup — silent stale capture in keyed lists). Printed once per
	// file+message, so recompiles don't re-warn
	if (built.warnings?.length) {
		for (const warning of built.warnings) {
			const key = `${id}:${warning.message}`;
			if (!warnedTransforms.has(key)) {
				warnedTransforms.add(key);
				console.warn(
					`\nWARNING in ${id}:${warning.startLine + 1},${warning.startChar}: ${warning.message} [${warning.code}] (${compileErrorUrl(warning.code)})`,
				);
			}
		}
	}

	// When a component is compiled with a `?client` override in a test run,
	// any child components it imports must be compiled the same way --
	// otherwise mounting the parent would try to render SSR children (which
	// don't show anything). Pass the override on to imported components:
	// relative `.torp` imports, and bare imports into packages that ship
	// `.torp` files (e.g. `@torpor/ui/*` or `phosphor-torpor/*`), whose
	// re-export barrels would otherwise be compiled for the default side
	if (options?.test && override) {
		transformed = propagateOverride(transformed, override, path.dirname(cleanId(id)));
	}

	if (built.styles) {
		for (let style of built.styles) {
			// Add a dynamic import for the component's CSS with a name from
			// the hash and add the styles to a map. Then resolveId will
			// pass the CSS id onto load, which will load the the actual CSS
			// from the map
			transformed = `import '${style.hash}.css';\n` + transformed;
			styles.set(style.hash + ".css", style.style);
		}
	}

	if (hmr) {
		transformed += hmrCode(template, cleanId(id), transformed);
	}

	if (options?.server) {
		transformed += sourceCode(transformed, cleanId(id), root);
	}

	//printTransformed(transformed);

	// TODO: Compile typescript only if script lang="ts" or config.lang="ts"
	return transformWithOxc(transformed, id.replace(/\.torp.*$/, ".ts"));
}

/**
 * Builds the code that tags a server component with its source path,
 * relative to the project root -- the same as its key in the client build's
 * manifest. A server `lazy` component reports the path in the head it
 * renders, so that @torpor/build can preload the component's client chunk.
 */
function sourceCode(code: string, file: string, root: string): string {
	// At the start of a line, so that it can't match inside a string
	const name = /^export\s+default\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/m.exec(code)?.[1];
	if (name === undefined) return "";
	const source = path.relative(root, file).split(path.sep).join("/");
	return `\n${name}[Symbol.for("torp.Source")] = ${JSON.stringify(source)};\n`;
}

/**
 * Builds the code that makes a compiled component module hot-reloadable under
 * Vite's dev server: each component is rebound to a stable wrapper (see
 * `t_hmr_wrap` in @torpor/view), so that the modules that import it render the
 * new code, and the module accepts its own updates by re-rendering the
 * components' instances in place, keeping their state. If that fails, or the
 * module exports anything besides its components (which importers would keep
 * the old values of), the page reloads as before.
 */
function hmrCode(template: Template, id: string, code: string): string {
	const names = template.components.map((c) => c.name!);
	const ids = names.map((name) => `${id}#${name}`);

	let result = `
import { t_hmr_wrap as __t_hmr_wrap, t_hmr_apply as __t_hmr_apply } from "@torpor/view";
${names.map((name, i) => `${name} = __t_hmr_wrap(${JSON.stringify(ids[i])}, ${name});`).join("\n")}
`;

	if (!hasOtherExports(code, names)) {
		result += `if (import.meta.hot) {
	import.meta.hot.accept((mod) => {
		if (!mod || !__t_hmr_apply(${JSON.stringify(ids)})) import.meta.hot.invalidate();
	});
}
`;
	}

	return result;
}

/**
 * Whether compiled component code exports values other than its components
 * (types are fine: they're erased)
 */
function hasOtherExports(code: string, names: string[]): boolean {
	for (const match of code.matchAll(/^export\s+(.*)$/gm)) {
		const rest = match[1];
		if (/^(type|interface|declare)\b/.test(rest)) continue;
		const fn = /^(?:default\s+)?function\s+([\w$]+)/.exec(rest);
		if (fn !== null && names.includes(fn[1])) continue;
		return true;
	}
	return false;
}

/**
 * Rewrites a component's imports so that the components it imports get the
 * same `?client` override:
 *
 * - relative `.torp` imports get the query appended
 * - bare package imports that resolve into a torpor package (one that ships
 *   `.torp` files, e.g. `@torpor/ui/Progress` or `phosphor-torpor/lib/Camera`)
 *   get the query appended too -- their specifiers don't end in `.torp`, but
 *   they resolve to `.torp` files (directly or through plain-JS re-export
 *   barrels), so without the query they'd be compiled for the default side
 */
function propagateOverride(code: string, override: "client", importerDir: string): string {
	let result = code;

	// Relative (or bare-but-.torp-suffixed) imports without an existing query
	result = result.replace(/(from\s*['"])([^'"]+\.torp)(['"])/g, `$1$2?${override}$3`);

	// Bare package imports (e.g. `@torpor/ui/Progress`)
	result = result.replace(
		/(from\s*['"])([^'".#/][^'"]*)(['"])/g,
		(match: string, pre: string, specifier: string, post: string) => {
			if (specifier.includes("?")) {
				return match;
			}
			if (!isTorporPackageImport(specifier, importerDir)) {
				return match;
			}
			return `${pre}${specifier}?${override}${post}`;
		},
	);

	return result;
}

/**
 * Cache of whether a package (per importing directory) is a torpor package
 */
const torporPackages = new Map<string, boolean>();

/**
 * Whether a bare import specifier (e.g. `@torpor/ui/Progress`) resolves into a
 * package that ships `.torp` files, and so needs override queries passed on
 * to it
 */
function isTorporPackageImport(specifier: string, importerDir: string): boolean {
	// The package name, without any subpath (`pkg` or `@scope/pkg`)
	const pkgName = /^(@[^/]+\/[^/]+|[^@./][^/]*)/.exec(specifier)?.[0];
	if (!pkgName) {
		return false;
	}

	const cacheKey = `${importerDir}\0${pkgName}`;
	let isTorpor = torporPackages.get(cacheKey);
	if (isTorpor === undefined) {
		isTorpor = packageShipsTorp(pkgName, importerDir);
		torporPackages.set(cacheKey, isTorpor);
	}
	return isTorpor;
}

/**
 * Whether a package is a torpor package: it declares a `torpor` entry in its
 * package.json (usually `true`, or a path mirroring the `svelte` field
 * convention), or any of its export targets is a `.torp` file
 */
function packageShipsTorp(pkgName: string, importerDir: string): boolean {
	const packageJsonPath = findPackageJson(pkgName, importerDir);
	if (!packageJsonPath) {
		return false;
	}

	try {
		const pkg = JSON.parse(readFileSync(packageJsonPath, "utf8"));
		if (pkg.torpor === true || typeof pkg.torpor === "string") {
			return true;
		}
		return exportsIncludeTorp(pkg.exports);
	} catch {
		return false;
	}
}

/**
 * Finds a package's package.json, either by resolving it through the
 * package's own exports map, or (when the exports map doesn't expose
 * `./package.json`) through a node_modules walk-up from the importing file
 */
function findPackageJson(pkgName: string, importerDir: string): string | undefined {
	try {
		const require = createRequire(path.join(importerDir, "index.js"));
		const packageJson = require.resolve(`${pkgName}/package.json`);
		if (path.isAbsolute(packageJson)) {
			return packageJson;
		}
	} catch {
		// Fall through to the node_modules walk-up below
	}

	let dir = importerDir;
	while (true) {
		const packageJson = path.join(dir, "node_modules", ...pkgName.split("/"), "package.json");
		if (existsSync(packageJson)) {
			return packageJson;
		}
		const parent = path.dirname(dir);
		if (parent === dir) {
			return undefined;
		}
		dir = parent;
	}
}

function exportsIncludeTorp(exports: unknown): boolean {
	if (typeof exports === "string") {
		return exports.endsWith(".torp");
	}
	if (Array.isArray(exports)) {
		return exports.some(exportsIncludeTorp);
	}
	if (exports && typeof exports === "object") {
		return Object.values(exports).some(exportsIncludeTorp);
	}
	return false;
}

/*
function printTransformed(transformed: string) {
	console.log(
		transformed
			.split("\n")
			.map((l, i) => `${(i + 1).toString().padEnd(3)} ${l}`)
			.join("\n"),
	);
}
*/

export type { Options };
