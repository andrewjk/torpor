import type Server from "../server/Server";
import type Site from "./Site";
import type Adapter from "../types/Adapter";

/**
 * The known adapter packages, in preference order, with the platform env
 * markers that select them when the site is built in a deployment
 * environment. Only packages that are actually installed (somewhere in the
 * site's node_modules) can be resolved.
 */
const ADAPTER_PACKAGES = [
	{
		// The preferred fallback: a node server runs anywhere
		pkg: "@torpor/adapter-node",
		platforms: [] as string[],
	},
	{
		pkg: "@torpor/adapter-cloudflare",
		// Set when building in a Cloudflare Pages environment
		platforms: ["CF_PAGES"],
	},
	{
		pkg: "@torpor/adapter-vercel",
		platforms: ["VERCEL"],
	},
	{
		pkg: "@torpor/adapter-netlify",
		platforms: ["NETLIFY"],
	},
];

/**
 * Loads an adapter package installed for the site, returning undefined when
 * it isn't. It's found from the site's root, as @torpor/build can't see the
 * site's own dependencies (e.g. with pnpm), and imported by its file path, so
 * that bundlers never try to resolve adapter packages from @torpor/build.
 */
async function loadAdapterPackage(pkg: string, root: string): Promise<Adapter | undefined> {
	const entry = findPackageEntry(pkg, root);
	if (!entry) return undefined;
	try {
		const { pathToFileURL } = process.getBuiltinModule("node:url");
		return adapterOf(await import(/* @vite-ignore */ pathToFileURL(entry).href));
	} catch {
		return undefined;
	}
}

/** The ES module entry of a package in a `node_modules` at or above `root`. */
function findPackageEntry(pkg: string, root: string): string | undefined {
	const fs = process.getBuiltinModule("node:fs");
	const path = process.getBuiltinModule("node:path");
	for (let dir = path.resolve(root); ; dir = path.dirname(dir)) {
		const folder = path.join(dir, "node_modules", pkg);
		const manifest = path.join(folder, "package.json");
		if (fs.existsSync(manifest)) {
			const json = JSON.parse(fs.readFileSync(manifest, "utf-8"));
			const entry = exportEntry(json.exports) ?? json.module ?? json.main;
			return typeof entry === "string" ? path.join(folder, entry) : undefined;
		}
		if (path.dirname(dir) === dir) return undefined;
	}
}

/** The import entry for "." in a package's `exports`. */
function exportEntry(exports: unknown): string | undefined {
	if (typeof exports === "string") return exports;
	if (!exports || typeof exports !== "object") return undefined;
	const map = exports as Record<string, unknown>;
	const root = "." in map ? map["."] : map;
	if (typeof root === "string") return root;
	if (!root || typeof root !== "object") return undefined;
	const conditions = root as Record<string, unknown>;
	for (const condition of ["import", "default"]) {
		const value = conditions[condition];
		const entry = typeof value === "string" ? value : exportEntry(value);
		if (entry) return entry;
	}
	return undefined;
}

/**
 * The adapter a package exports: its default export, or else its one named
 * export that is an adapter (e.g. `node` from `@torpor/adapter-node`).
 */
export function adapterOf(mod: Record<string, unknown>): Adapter | undefined {
	if (isAdapter(mod.default)) return mod.default;
	const adapters = Object.values(mod).filter(isAdapter);
	return adapters.length === 1 ? adapters[0] : undefined;
}

function isAdapter(value: unknown): value is Adapter {
	return (
		typeof value === "object" &&
		value !== null &&
		typeof (value as { serve?: unknown }).serve === "function"
	);
}

export type AdapterResolution = {
	/** The resolved adapter, or undefined when none could be found */
	adapter: Adapter | undefined;
	/** The package the adapter was resolved from */
	pkg: string | undefined;
	/** Why the adapter was chosen, for logging */
	reason: string;
};

export type ResolveAdapterOptions = {
	/** The environment to check for platform markers (defaults to process.env) */
	env?: Record<string, string | undefined>;
	/** The site's root, where its packages are installed (defaults to the cwd) */
	root?: string;
	/** Loads an adapter package by name (defaults to importing it from `root`) */
	load?: (pkg: string) => Promise<Adapter | undefined>;
};

/**
 * Finds an adapter to use when the site doesn't set one explicitly:
 *
 * 1. A platform build environment (e.g. `CF_PAGES` for Cloudflare Pages)
 *    selects its adapter, when the adapter package is installed.
 * 2. Otherwise an installed adapter is used, preferring `adapter-node`
 *    (a node server runs anywhere).
 * 3. Otherwise nothing is found, and the caller decides what to do (warn,
 *    or serve on the current runtime).
 */
export async function resolveAdapter(
	options: ResolveAdapterOptions = {},
): Promise<AdapterResolution> {
	const env = options.env ?? process.env;
	const root = options.root ?? process.cwd();
	const load = options.load ?? ((pkg: string) => loadAdapterPackage(pkg, root));

	// Import each package at most once
	const loaded = new Map<string, Adapter | undefined>();
	const loadOnce = async (pkg: string) => {
		if (!loaded.has(pkg)) loaded.set(pkg, await load(pkg));
		return loaded.get(pkg);
	};

	// 1. A deployment environment selects its adapter
	for (const candidate of ADAPTER_PACKAGES) {
		for (const marker of candidate.platforms) {
			if (env[marker] === undefined) continue;
			const adapter = await loadOnce(candidate.pkg);
			if (adapter) {
				return { adapter, pkg: candidate.pkg, reason: `${marker} detected` };
			}
		}
	}

	// 2. An installed adapter (the list is in preference order)
	for (const candidate of ADAPTER_PACKAGES) {
		const adapter = await loadOnce(candidate.pkg);
		if (adapter) {
			return { adapter, pkg: candidate.pkg, reason: "installed" };
		}
	}

	return { adapter: undefined, pkg: undefined, reason: "none found" };
}

/**
 * The current runtime, when preview can serve a fetch handler without an
 * adapter package. (Node's request conversion lives in adapter-node, so
 * node is deliberately not handled here.)
 */
function currentRuntime(): "bun" | "deno" | undefined {
	const global = globalThis as any;
	if (global.Bun) return "bun";
	if (global.Deno) return "deno";
	return undefined;
}

/**
 * Serves the built output on the current runtime, for when no adapter
 * package could be found. Returns false when the runtime isn't supported.
 */
function serveOnCurrentRuntime(server: Server): boolean {
	const runtime = currentRuntime();
	if (!runtime) return false;

	const global = globalThis as any;
	const port = parseInt(process.env.PORT ?? "7059");
	const hostname = process.env.HOST ?? "localhost";
	console.log(`[torpor] Serving on the ${runtime} runtime at ${hostname}:${port}`);

	if (runtime === "bun") {
		global.Bun.serve({ port, hostname, fetch: (req: Request) => server.fetch(req) });
	} else {
		global.Deno.serve({ port, hostname }, (req: Request) => server.fetch(req));
	}
	return true;
}

// The resolution is cached per process, and the "Using ..." message is only
// logged once
const cache = new Map<string, Promise<AdapterResolution>>();
let loggedPkg: string | undefined;

function getCachedResolution(root: string): Promise<AdapterResolution> {
	let resolution = cache.get(root);
	if (!resolution) {
		resolution = resolveAdapter({ root });
		cache.set(root, resolution);
	}
	return resolution;
}

function logAdapter(pkg: string, reason: string): void {
	if (loggedPkg === pkg) return;
	loggedPkg = pkg;
	console.log(`[torpor] Using the ${pkg.replace("@torpor/adapter-", "")} adapter (${reason})`);
}

/**
 * The adapter used when the site doesn't set one explicitly. Rather than
 * being a real adapter, it resolves one at the time it's needed (see
 * `resolveAdapter`), and as a last resort serves the built output on the
 * current runtime -- Bun and Deno can serve a fetch handler natively, while
 * node needs `@torpor/adapter-node`.
 *
 * Dev mode is not affected: with no `dev` hook, the framework's default
 * Node-runtime dev plugin is used.
 */
/**
 * Marks the default adapter, which can be a different copy of this module in
 * the site's config (loaded through Vite) than in the build.
 */
const DEFAULT_ADAPTER = Symbol.for("torp.DefaultAdapter");

const defaultAdapter: Adapter = {
	// @ts-ignore
	[DEFAULT_ADAPTER]: true,
	async serve(server, site, runtime) {
		const { adapter, pkg, reason } = await getCachedResolution(site.root);
		if (adapter && pkg) {
			logAdapter(pkg, reason);
			await adapter.serve(server, site, runtime);
			return;
		}
		if (serveOnCurrentRuntime(server)) {
			// Run the site's schedules on time in this process
			await runtime?.startSchedules();
			return;
		}
		console.log(
			"[torpor] No adapter found -- install one (e.g. `pnpm add @torpor/adapter-node`) or set `site.adapter` in site.config.ts",
		);
	},
	async prebuild(site) {
		const { adapter, pkg, reason } = await getCachedResolution(site.root);
		if (!adapter || !pkg) return;
		logAdapter(pkg, reason);
		await adapter.prebuild?.(site);
	},
	async postbuild(site, result) {
		const { adapter, pkg, reason } = await getCachedResolution(site.root);
		if (!adapter || !pkg) return;
		logAdapter(pkg, reason);
		await adapter.postbuild?.(site, result);
	},
};

export default defaultAdapter;

/**
 * The module with the site's default service drivers: its adapter's, or,
 * when the site doesn't set an adapter, the one `defaultAdapter` resolves to.
 */
export async function adapterDrivers(site: Site): Promise<string | undefined> {
	if (!(site.adapter as any)[DEFAULT_ADAPTER]) return site.adapter.drivers;
	const { adapter } = await getCachedResolution(site.root);
	return adapter?.drivers;
}
