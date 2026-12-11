import { readFileSync } from "node:fs";
import path from "node:path";
import { Plugin } from "vite";
import type { ResolvedOpenApiOptions } from "../openapi/types";
import { OPEN_API_STATE_KEY } from "../openapi/plugin";
import { normalizeBasePath, normalizeOrigin } from "./basePath";
import { normalizeI18n } from "./locale";
import { normalizeCsp } from "./csp";
import { adapterDrivers } from "./defaultAdapter";
import Site from "./Site";
import type ModulePreloads from "../types/ModulePreloads";
import { SERVER_ROUTE } from "../types/RouteType";
import { isServerRoute } from "./serverOnly";
import isServerPage from "./serverPages";

export const MANIFEST_MODULE_ID = "@torpor/build/manifest";

const moduleId = MANIFEST_MODULE_ID;

const LOAD_EXPORT_RE =
	/[{,]\s*load\s*[:(]|\bexport\s+(?:async\s+)?(?:function|const|let|var)\s+load\b|\bexport\s*\{[^}]*\bload\b/;

export function hasLoadExport(source: string): boolean {
	return LOAD_EXPORT_RE.test(source);
}

/**
 * A Vite plugin that provides information about the app to both clientEntry and
 * serverEntry.
 */
export default function manifest(
	site: Site,
	server = false,
	dev = false,
	// The client chunks each page needs, from the client build (production
	// server builds only)
	preloads?: ModulePreloads,
): Plugin {
	return {
		name: "torpor-manifest",
		// A server page's module isn't imported by the client, but its `lazy`
		// components (its islands) must be in the client build. Building the
		// module as a chunk of its own, which is never loaded, gives each of
		// them a chunk (see clientPreloads' `lazy`)
		buildStart() {
			if (server || dev) return;
			for (const route of site.routes) {
				if (route.file && isServerPage(site.root, route)) {
					this.emitFile({ type: "chunk", id: path.join(site.root, route.file) });
				}
			}
		},
		resolveId: {
			order: "pre",
			handler(id) {
				if (id === moduleId) {
					return id;
				}
			},
		},
		// @ts-ignore
		async load(id, viteOptions) {
			if (id === moduleId) {
				let serverRequest = server && !!viteOptions?.ssr;

				// Validate here, so bad config fails the build
				const base = normalizeBasePath(site.basePath);
				const i18n = normalizeI18n(site.i18n);
				const csp = normalizeCsp(site.csp);
				if (site.sitemap && !site.origin) {
					throw new Error(
						`site.sitemap requires site.origin to be set (it is the host of the urls)`,
					);
				}
				if (site.origin) {
					normalizeOrigin(site.origin);
				}
				if (typeof site.sitemap === "object" && site.sitemap !== null) {
					if (site.sitemap.path !== undefined && !site.sitemap.path.startsWith("/")) {
						throw new Error(
							`The sitemap path must be an absolute path (e.g. "/sitemap.xml"), got "${site.sitemap.path}"`,
						);
					}
				} else if (typeof site.sitemap === "string" && !site.sitemap.startsWith("/")) {
					throw new Error(
						`The sitemap path must be an absolute path (e.g. "/sitemap.xml"), got "${site.sitemap}"`,
					);
				}

				// If there are inline endpoints, site plugins, an OpenAPI
				// document or an env schema, and we're building for the server,
				// we need to import the config file to access them. On the
				// client, the config file is never imported, keeping server
				// code out of the client bundle.
				const hasInline = site.routes.some((r) => r.endPoint && !r.file);
				const hasPlugins = site.plugins.length > 0;
				const hasOpenApi = site.pluginState.has(OPEN_API_STATE_KEY);
				const hasEnv = !!site.env;
				const hasMiddleware = site.middleware.length > 0;
				const hasRuntimeSitemap = typeof site.sitemap === "object" && site.sitemap !== null;
				const hasDrivers = !!(site.storage || site.kv || site.mail || site.db || site.queue);
				const hasInlineJobs = [...site.schedules, ...site.queueConsumers].some((job) => !job.file);
				const configImport =
					hasInline ||
					hasPlugins ||
					hasOpenApi ||
					hasEnv ||
					hasRuntimeSitemap ||
					hasMiddleware ||
					hasDrivers ||
					hasInlineJobs
						? serverRequest && site.configFile
							? `import __site from ${JSON.stringify(site.configFile)};`
							: ""
						: "";

				// The env schema is handed to @torpor/build/env at startup, so
				// that `env()` calls in route code can validate against it
				const envGlue =
					serverRequest && hasEnv && site.configFile
						? `import { setEnvSchema } from "@torpor/build/env";
setEnvSchema(__site.env);`
						: "";

				// The site's service drivers (`site.storage` etc) and the deploy
				// adapter's defaults are handed to @torpor/build/services at
				// startup. The defaults come from their own module, so that the
				// adapter's build code stays out of the server bundle
				const defaultDrivers = serverRequest ? await adapterDrivers(site) : undefined;
				const driversGlue = serverRequest
					? [
							hasDrivers && site.configFile
								? `import { setDrivers as __setDrivers } from "@torpor/build/services";
__setDrivers(__site);`
								: "",
							defaultDrivers
								? `import __adapterDrivers from ${JSON.stringify(defaultDrivers)};
import { setDefaultDrivers as __setDefaultDrivers } from "@torpor/build/services";
__setDefaultDrivers(__adapterDrivers);`
								: "",
						].join("\n")
					: "";

				// Site plugins are run when the server starts up (in dev and in
				// production), so that routes they register are available at
				// runtime. Top-level await is fine here: this module is only
				// loaded through Vite's SSR pipeline
				const pluginLoop =
					serverRequest && hasPlugins
						? `for (const __plugin of __site.plugins ?? []) { await __plugin(__site); }`
						: "";

				// The OpenAPI document endpoint is generated code (rather than an
				// inline endpoint) because it must load each route file -- which
				// only works from module code that Vite processes/bundles. The
				// options live in `site.pluginState` (set by the plugin), so they
				// are available both here and in the generated runtime code
				const openApiOptions = site.pluginState.get(OPEN_API_STATE_KEY) as
					| ResolvedOpenApiOptions
					| undefined;
				const openApiGlue =
					serverRequest && openApiOptions && site.configFile
						? openApiGlueCode(site, openApiOptions)
						: "";

				const openApiRoute =
					serverRequest && openApiOptions
						? `{ path: ${JSON.stringify(openApiOptions.path)}, type: ${SERVER_ROUTE}, endPoint: () => Promise.resolve({ default: { get: __openApiGet } }), subFolder: undefined },`
						: "";

				// A runtime sitemap, when `site.sitemap` is a `{ get }` config:
				// a server endpoint that reads urls and serves the XML
				const sitemapOptions =
					typeof site.sitemap === "object" && site.sitemap !== null ? site.sitemap : undefined;
				const sitemapGlue =
					serverRequest && sitemapOptions && site.configFile
						? `
import { sitemapResponse } from "@torpor/build/discovery";
async function __sitemapGet(event) {
	return await sitemapResponse(__site.sitemap, ${JSON.stringify(base)}, event, ${JSON.stringify(normalizeI18n(site.i18n) ?? null)} ?? undefined);
}
`
						: "";
				const sitemapRoute =
					serverRequest && sitemapOptions
						? `{ path: ${JSON.stringify(sitemapOptions.path ?? "/sitemap.xml")}, type: ${SERVER_ROUTE}, endPoint: () => Promise.resolve({ default: { get: __sitemapGet } }), subFolder: undefined },`
						: "";

				return `
${!serverRequest ? "const load = { default: { load: true } };" : ""}
${configImport}
${envGlue}
${driversGlue}
${pluginLoop}
${openApiGlue}
${sitemapGlue}
export default {
  base: ${JSON.stringify(base)},
  viewTransitions: ${!!site.viewTransitions},
  staticData: ${!!site.adapter.static},
  ${i18n ? `i18n: ${JSON.stringify(i18n)},` : ""}
  ${serverRequest && csp ? `csp: ${JSON.stringify(csp)},` : ""}
  ${serverRequest && site.origin ? `origin: ${JSON.stringify(normalizeOrigin(site.origin))},` : ""}
  dev: ${!!dev},
  ${serverRequest && hasMiddleware ? "middleware: __site.middleware ?? []," : ""}
  ${serverRequest && preloads ? `preloads: ${JSON.stringify(preloads)},` : ""}
  ${serverRequest ? jobsCode(site) : ""}
  routes: [
    ${site.routes
			.map((r) => {
				let endPoint: string;
				const serverPage = isServerPage(site.root, r);
				if (serverPage && !serverRequest) {
					// The client only needs to know that the server renders it
					endPoint = `() => Promise.resolve({ default: { render: "server" } })`;
				} else if (!r.file) {
					// Inline endpoint (no file)
					if (serverRequest) {
						const key = `${r.path}:${r.type}`;
						endPoint = `() => Promise.resolve({ default: __site.inlineEndPoints[${JSON.stringify(key)}] })`;
					} else {
						// Client-side stub: check if the inline
						// endpoint has a load function
						const haveLoad =
							typeof (r.endPoint as Record<string, unknown> | undefined)?.load === "function";
						endPoint = haveLoad ? "() => load" : "undefined";
					}
				} else if (serverRequest || !isServerRoute(r)) {
					const filePath = path.join(site.root, r.file);
					// NOTE: No `@vite-ignore` here, so that Vite processes the import:
					// in dev the module runner transforms the file on the fly, and in
					// a production build Rollup bundles the route into a chunk and
					// rewrites the import -- leaving the raw source path in place
					// would hand Node/wrangler `.ts`/`.torp` files it can't load
					const importExpr = `() => import("${filePath}")`;
					// A .torp file's default export is a component, so wrap it
					// as a PageEndPoint ({ component }) for the entries
					endPoint = r.file.endsWith(".torp")
						? `${importExpr}.then((m) => ({ default: { component: m.default } }))`
						: importExpr;
				} else {
					// On the client, for a server route, we need to check
					// whether there's a load function and set a dummy endPoint
					// if so. The correct endpoint will be hit in clientEntry
					const haveLoad = hasLoadExport(readFileSync(path.join(site.root, r.file), "utf8"));
					endPoint = haveLoad ? "() => load" : "undefined";
				}
				const sub = r.subFolder ? `"${r.subFolder}"` : "undefined";
				const render = serverPage ? `, render: "server"` : "";
				return `{ path: "${r.path}", type: ${r.type}, endPoint: ${endPoint}, subFolder: ${sub}${render} },`;
			})
			.join("\n    ")}
    ${openApiRoute}
    ${sitemapRoute}
  ],
};
`;
			}
		},
	};
}

/**
 * The site's schedules and queue consumers, for the server runtime. Files are
 * imported lazily, like routes; inline handlers come from the config file.
 */
function jobsCode(site: Site): string {
	const loader = (file: string | undefined, inline: string) =>
		file
			? `() => import(${JSON.stringify(path.join(site.root, file))})`
			: `() => Promise.resolve({ default: ${inline}.handler })`;
	const schedules = site.schedules.map(
		(job, i) =>
			`{ cron: ${JSON.stringify(job.cron)}, handler: ${loader(job.file, `__site.schedules[${i}]`)} }`,
	);
	const queues = site.queueConsumers.map(
		(job, i) =>
			`{ name: ${JSON.stringify(job.name)}, handler: ${loader(job.file, `__site.queueConsumers[${i}]`)} }`,
	);
	return `jobs: { schedules: [${schedules.join(", ")}], queues: [${queues.join(", ")}] },`;
}

/**
 * Generates the module code for the OpenAPI document endpoint: a map of
 * route path to endpoint loader, and a handler (from `createOpenApiHandler`)
 * that builds the document from them. Exported so its wiring can be tested.
 */
export function openApiGlueCode(site: Site, options: ResolvedOpenApiOptions): string {
	const loaders = site.routes
		.filter((r) => r.type === SERVER_ROUTE)
		// Don't document the docs page itself
		.filter((r) => r.path !== options.docs)
		.map((r) => {
			if (!r.file) {
				const key = `${r.path}:${r.type}`;
				return `${JSON.stringify(r.path)}: () => Promise.resolve({ default: __site.inlineEndPoints[${JSON.stringify(key)}] })`;
			}
			const filePath = path.join(site.root, r.file);
			return `${JSON.stringify(r.path)}: () => import(${JSON.stringify(filePath)})`;
		})
		.join(",\n    ");

	return `
import { createOpenApiHandler, OPEN_API_STATE_KEY } from "@torpor/build/openapi";
const __openApiRoutes = {
    ${loaders}
};
// The handler is called with the request's event, so the extend hook can
// build a document from it (e.g. one document per route param)
const __openApiGet = createOpenApiHandler(
    __openApiRoutes,
    () => __site.pluginState.get(OPEN_API_STATE_KEY),
);
`;
}
