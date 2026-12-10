import { readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import type Site from "../site/Site";

const ADAPTER_PACKAGE = /^@torpor\/adapter-[^/]+$/;
const ADAPTER_PREFIX = "\0torpor-adapter-stub:";
const SERVER_SITE = "\0torpor-server-site";

/**
 * Makes the config file safe to run in server code. The server runtime
 * imports it for what it needs at runtime (inline routes and jobs,
 * middleware, drivers...), but it's written for the build:
 *
 * - It imports its deploy adapter, which is build code (Vite, child
 *   processes, the filesystem): bundled into a Cloudflare worker, that fails
 *   to build. The config file's adapter imports get empty stand-ins, as
 *   nothing at runtime uses `site.adapter`. Other files that import an
 *   adapter (e.g. a route using `upgradePair` from `@torpor/adapter-node`)
 *   get the real one.
 * - It adds file routes (`addRouteFolder` reads the routes folder), which
 *   the server gets from the manifest instead, and which a deploy may not
 *   have. Its `Site` is one that skips them.
 */
export default function configForServer(site: Site): Plugin {
	return {
		name: "torpor-config-for-server",
		enforce: "pre",
		resolveId(source, importer, options) {
			if (!importer || !site.configFile) return;
			const adapter = ADAPTER_PACKAGE.test(source);
			if (!adapter && source !== "@torpor/build") return;
			const server = options?.ssr || (this as any).environment?.config?.consumer === "server";
			if (!server) return;
			if (path.resolve(importer.split("?")[0]) !== path.resolve(site.configFile)) return;
			return adapter ? ADAPTER_PREFIX + source : SERVER_SITE;
		},
		load(id) {
			if (id === SERVER_SITE) return SERVER_SITE_CODE;
			if (!id.startsWith(ADAPTER_PREFIX) || !site.configFile) return;
			const source = id.slice(ADAPTER_PREFIX.length);
			return adapterStubCode(importedNames(readFileSync(site.configFile, "utf8"), source));
		},
	};
}

/** `@torpor/build`, for the config file in server code: with a `Site` whose file routes come from the manifest. */
const SERVER_SITE_CODE = `import { Site as BuildSite } from "@torpor/build";
export * from "@torpor/build";
export class Site extends BuildSite {
	constructor() {
		super();
		this.serverRuntime = true;
	}
}`;

/** The stand-in module for an adapter package, with the names a file imports from it. */
export function adapterStubCode(names: string[]): string {
	const exports = names
		.filter((name) => name !== "default")
		.map((name) => `export const ${name} = adapter;`);
	return [
		"// The deploy adapter is build code; server code doesn't use it. A",
		"// stand-in that can be called and read from, as the config may make its",
		"// adapter (e.g. `electron({ window })`) or read one of its properties",
		"const adapter = new Proxy(function () {}, {",
		'	get: (_target, key) => (key === "then" || typeof key === "symbol" ? undefined : adapter),',
		"	apply: () => adapter,",
		"	construct: () => adapter,",
		"});",
		"export default adapter;",
		...exports,
	].join("\n");
}

/**
 * The names a module's code imports from a package (`default` for a default
 * import), from its import statements.
 */
export function importedNames(code: string, source: string): string[] {
	const escaped = source.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
	const statement = new RegExp(`import\\s+([^;'"]*?)\\s+from\\s*["']${escaped}["']`, "g");
	const names = new Set<string>();
	for (const [, clause] of code.matchAll(statement)) {
		// Type-only imports are erased, and never reach the bundle
		if (/^type\s/.test(clause)) continue;
		const named = /\{([^}]*)\}/.exec(clause);
		for (const part of named?.[1].split(",") ?? []) {
			const spec = part.trim();
			if (!spec || /^type\s/.test(spec)) continue;
			names.add(spec.split(/\s+as\s+/)[0].trim());
		}
		const head = clause.replace(/\{[^}]*\}/, "").replace(/\*\s*as\s+[\w$]+/, "");
		if (/^\s*[\w$]+\s*(,|$)/.test(head)) names.add("default");
	}
	return [...names];
}
