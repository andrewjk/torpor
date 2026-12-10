import type CspOptions from "../types/CspOptions";
import type I18nOptions from "../types/I18nOptions";
import { type Plugin, type UserConfig } from "vite";
import type Adapter from "../types/Adapter";
import type { SitemapOptions } from "../discovery/sitemap";
import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import type { StandardSchemaV1 } from "../types/StandardSchema";
import type SitePlugin from "../types/SitePlugin";
import type { InlineEndPoint } from "../types/Route";
import type PageServerEndPoint from "../types/PageServerEndPoint";
import type Route from "../types/Route";
import type ServerEndPoint from "../types/ServerEndPoint";

// Any endpoint, whatever its route, schemas and typed middleware (whose
// handlers' events are narrower than an unannotated endpoint's)
type AnyServerEndPoint = ServerEndPoint<any, any, any>;
type AnyPageServerEndPoint = PageServerEndPoint<any, any, any, any>;
import type Budgets from "../types/Budgets";
import { parseCron } from "../services/cron";
import type { QueueHandler, ScheduleHandler } from "../services/jobs";
import type { DbDriver, KvDriver, MailDriver, QueueDriver, StorageDriver } from "../services/types";
import type ServerHook from "../types/ServerHook";
import {
	ERROR_ROUTE,
	HOOK_ROUTE,
	HOOK_SERVER_ROUTE,
	LAYOUT_ROUTE,
	LAYOUT_SERVER_ROUTE,
	PAGE_ROUTE,
	PAGE_SERVER_ROUTE,
	RouteType,
	SERVER_ROUTE,
} from "../types/RouteType";
import defaultAdapter from "./defaultAdapter";

// Node's path module, which Site only needs at build time. It's loaded when
// it's used rather than imported, so that server code that runs the config
// file (e.g. a Cloudflare worker) doesn't need it
function fpath(): typeof import("node:path") {
	return process.getBuiltinModule("node:path");
}

// 1. The user sets this up
// 2. It is passed into serverEntry and clientEntry through a Vite plugin
//    (defined in manifest.ts)
// 3. In those files, it is used to build a Router

/**
 * The Site class contains the information necessary to setup a @torpor/build
 * site, including routes, plugins, and options.
 */
export default class Site {
	root: string;
	/**
	 * The directory the build is written to: an absolute path, or a path
	 * relative to `root`. Defaults to `"dist"`.
	 *
	 * Set it to give an app its own output when several apps share one source
	 * root -- e.g. a web and an Electron app that both build from the same
	 * package via `addRouteFolder`. Without it they'd both write to
	 * `<root>/dist` and clobber each other.
	 */
	output?: string;
	routes: Route[] = [];
	/**
	 * Route folders registered with `addRouteFolder`, in registration order.
	 * The dev server uses these to know which directories hold route files, so
	 * adding or removing one can rebuild the route table without a restart.
	 */
	routeFolders: { folder: string; subFolder?: string }[] = [];
	/**
	 * Torpor site plugins, run when the site config is loaded (for dev and
	 * build) and when the server starts up. Use these to register extra
	 * routes (e.g. `openApi()` from `@torpor/build/openapi`) or add other
	 * framework-level functionality
	 */
	plugins: SitePlugin[] = [];
	/**
	 * Vite plugins to add to the client and server builds
	 */
	vitePlugins: Plugin[] = [];
	/**
	 * The site's adapter, e.g. from `@torpor/adapter-node`,
	 * `@torpor/adapter-cloudflare` or `@torpor/adapter-electron`. When not set,
	 * one is resolved when it's
	 * needed: a deployment environment (e.g. `CF_PAGES`) picks the platform's
	 * adapter when installed, an installed adapter is used otherwise, and
	 * preview falls back to serving on the current runtime. See
	 * defaultAdapter.ts
	 */
	adapter: Adapter = defaultAdapter;
	/**
	 * Extra inputs, as absolute file paths, that will be compiled with the
	 * output. What you do with them after that is up to you. File paths ending
	 * with server.ts/js will only be compiled with the server output
	 */
	inputs: string[] = [];
	/**
	 * Vite config options to merge with the standard Torpor build options.
	 * `plugins` and `build.rollupOptions.input` will be overridden, so you
	 * should set `Site.vitePlugins` and `Site.inputs` instead. Other options may be
	 * overridden or incompatible, so experimentation may be required
	 */
	viteConfig?: UserConfig;
	/**
	 * The path to the site.config file. Set automatically by the CLI; used by
	 * the manifest plugin to import inline endpoints for server builds.
	 */
	configFile?: string;
	/**
	 * A state map for plugins to store their configuration and state on the
	 * site, so that framework internals (e.g. the manifest plugin) and other
	 * plugins can read them back:
	 *
	 * ```ts
	 * const myKey = Symbol.for("my-plugin");
	 * site.pluginState.set(myKey, options);
	 * ```
	 *
	 * Prefer `Symbol.for("...")` keys (or plain strings) over `Symbol()`,
	 * because the user's config file and framework internals can be loaded as
	 * separate module instances -- registry symbols are shared across
	 * instances, `Symbol()` ones are not.
	 */
	pluginState: Map<PropertyKey, unknown> = new Map();
	/**
	 * The path the site is mounted under, e.g. "/app". Incoming server
	 * requests that don't carry it are not found; everything the framework
	 * generates (HTML attributes, redirect locations, paths from `route()`)
	 * gets it added. Server code and markup stay base-free.
	 */
	basePath: string = "";
	/**
	 * The site's locales, e.g. `{ locales: ["en", "fr"], defaultLocale: "en" }`.
	 * Every page is served in each locale, at `/fr/about` etc. (see
	 * `I18nOptions`), with the locale in `$page.locale`.
	 */
	i18n?: I18nOptions;
	/**
	 * A Content Security Policy for the site's pages. Torpor adds a nonce to
	 * the scripts and styles it writes (or hashes, for prerendered pages), so
	 * the policy needs no `'unsafe-inline'`. See `CspOptions`.
	 */
	csp?: CspOptions;
	/**
	 * Wraps client-side navigations in the View Transitions API -- where the
	 * browser supports it -- so pages cross-fade by default and can be
	 * animated with `::view-transition-old/new` CSS. Opt-in: off unless set
	 * to `true`. The initial hydration never transitions.
	 */
	viewTransitions?: boolean;
	/**
	 * Prerendering, applied to every page route that doesn't have (or
	 * inherit) a `prerender` flag of its own. `true` prerenders everything;
	 * a `Record<string, boolean>` maps route paths -- exact (`/about`) or
	 * prefix (`/blog/**` for a path and everything below it) -- to flags,
	 * with the most specific matching key winning. Route endpoint and
	 * layout flags always take precedence over this.
	 */
	prerender?: boolean | Record<string, boolean>;
	/**
	 * The site's absolute origin, e.g. "https://example.com". Required for
	 * a build-time sitemap (see `sitemap`), since there is no request to
	 * take the host from.
	 */
	origin?: string;
	/**
	 * Global middleware, run for every request before routing -- including
	 * requests that won't match a route (maintenance mode, legacy url
	 * redirects, etc). Each middleware's `enter` runs in order and may
	 * return a Response to short-circuit the request; `exit` hooks run in
	 * reverse after the handler. Middleware see the raw request url.
	 *
	 * Route middleware (scoped to a single route) is set on the route's
	 * server endpoint instead, e.g. `middleware: [...]` in
	 * `+page.server.ts` or `+server.ts`.
	 */
	middleware: MiddlewareFunction[] = [];
	/**
	 * Writes a sitemap.xml listing the prerendered pages at build time
	 * (see `prerender`). Pass a custom path (e.g. "/blog/sitemap.xml") or
	 * `true` for "/sitemap.xml"; requires `origin` to be set.
	 *
	 * For a runtime sitemap -- one that reads the database and keeps up with
	 * content that isn't prerendered -- pass a config instead, e.g.
	 * `sitemap = { get: async () => ["/posts/a", "/posts/b"] }`, which serves
	 * the XML live at that path (customizable with `path`).
	 */
	sitemap?: SitemapOptions | boolean | string;
	/**
	 * Limits on what each page may ship, checked by `tb --build`, which
	 * also reports how much JavaScript the heaviest pages load before they
	 * hydrate. `js` is the most gzipped JavaScript (in bytes) a page may load
	 * that way, e.g. `{ js: 250_000 }`; a page over it is a warning, or a
	 * build failure with `fail: true`. Chunks loaded later through dynamic
	 * imports don't count.
	 */
	budgets?: Budgets;
	/**
	 * A Standard Schema (zod, valibot, arktype, etc) used to validate (and
	 * parse) the server environment. When set, `env()` from
	 * `@torpor/build/env` checks the environment on first use per request and
	 * throws with the schema's issues -- so a missing or invalid key fails
	 * immediately instead of passing `undefined` along. The schema must
	 * validate synchronously.
	 */
	env?: StandardSchemaV1<unknown, TorporEnv>;
	/**
	 * The file storage driver for `storage` from `@torpor/build/services`,
	 * e.g. `s3({ ... })` from `@torpor/driver-s3`. Defaults to the deploy
	 * adapter's (the filesystem on Node, R2 on Cloudflare).
	 */
	storage?: StorageDriver;
	/**
	 * The key-value driver for `kv` from `@torpor/build/services`. Defaults to
	 * the deploy adapter's (memory on Node, Workers KV on Cloudflare).
	 */
	kv?: KvDriver;
	/**
	 * The mail driver for `mail` from `@torpor/build/services`, e.g.
	 * `resend({ ... })` from `@torpor/driver-resend`. Defaults to the deploy
	 * adapter's (printing messages on Node, Cloudflare's email service on
	 * Cloudflare).
	 */
	mail?: MailDriver;
	/**
	 * The SQL database driver for `db` from `@torpor/build/services`, e.g.
	 * `postgres({ url })` from `@torpor/driver-postgres`. Defaults to the
	 * deploy adapter's (an SQLite file on Node, D1 on Cloudflare).
	 */
	db?: DbDriver<any>;
	/**
	 * The queue driver for `queue` from `@torpor/build/services`. Defaults to
	 * the deploy adapter's (memory on Node, Cloudflare Queues on Cloudflare).
	 */
	queue?: QueueDriver;
	/** Jobs that run on a schedule, added with `addSchedule` */
	schedules: { cron: string; file?: string; handler?: ScheduleHandler }[] = [];
	/** Queue consumers, added with `addQueue` */
	queueConsumers: { name: string; file?: string; handler?: QueueHandler<any> }[] = [];
	/**
	 * Set on the site the server runtime gets from the config file, whose
	 * file routes come from the manifest: it skips adding them, so it doesn't
	 * read the routes folder (which a deploy may not have). Not for app code.
	 */
	serverRuntime = false;
	/**
	 * Inline endpoints keyed by `"path:type"`. Populated by `addRoute` when
	 * the user passes an inline endpoint object instead of a file path.
	 */
	inlineEndPoints: Record<string, InlineEndPoint> = {};

	constructor() {
		// (No process in a worker without Node compatibility)
		this.root = globalThis.process?.cwd() ?? "/";
	}

	/** The absolute output directory: `output` resolved against `root`, or `<root>/dist`. */
	get outputFolder(): string {
		return fpath().resolve(this.root, this.output ?? "dist");
	}

	/**
	 * Adds a folder of routes, based on the names of the files in the folder
	 * @param folder The folder containing the routes
	 * @param subFolder If a subFolder is set, all routes in the folder will be
	 * placed under the subFolder, and only hooks, layouts etc will be used if
	 * they have the same subFolder. This can be used to create e.g. an `api`
	 * set of routes with their own hook for authorization from various clients
	 */
	async addRouteFolder(folder: string, subFolder?: string): Promise<void> {
		if (this.serverRuntime) return;
		const routeFolder = fpath().join(this.root, folder);
		const fs = process.getBuiltinModule("node:fs/promises");
		const routeFiles = await fs.readdir(routeFolder, { recursive: true });
		if (subFolder !== undefined && !subFolder.startsWith("/")) {
			subFolder = "/" + subFolder;
		}
		// Remember the folder so dev can tell which directories hold route
		// files and rebuild the route table when one is added or removed
		if (!this.routeFolders.some((f) => f.folder === folder && f.subFolder === subFolder)) {
			this.routeFolders.push({ folder, subFolder });
		}
		for (let file of routeFiles) {
			// The file must start with `+` or `_` and end with `.js` or `.ts`
			if (/^(\+|_).+(\.js|\.ts)$/.test(fpath().basename(file))) {
				let routePath = this.#routePath(file);
				if (subFolder !== undefined) {
					routePath = subFolder + routePath;
				}
				let type = this.#routeType(file);
				file = fpath().relative(this.root, fpath().resolve(routeFolder, file));
				this.routes.push({
					path: routePath,
					file,
					type,
					subFolder: subFolder,
				});
			}
		}
		this.#sortRoutes();
	}

	/**
	 * Copies the runtime route state from a freshly loaded Site (produced by
	 * re-reading the site config) onto this one, so the running dev server can
	 * pick up route and config changes without a restart.
	 *
	 * Only route-relevant state is copied; Vite-config-level fields (`adapter`,
	 * `vitePlugins`, `viteConfig`, `inputs`) are left alone, since changing
	 * those needs a restart anyway.
	 *
	 * Returns true when the route table changed.
	 */
	applyRouteState(other: Site): boolean {
		const changed = !routesEqual(this.routes, other.routes);
		this.routes = other.routes;
		this.routeFolders = other.routeFolders;
		this.inlineEndPoints = other.inlineEndPoints;
		this.plugins = other.plugins;
		this.pluginState = other.pluginState;
		this.env = other.env;
		this.middleware = other.middleware;
		this.basePath = other.basePath;
		this.i18n = other.i18n;
		this.csp = other.csp;
		this.viewTransitions = other.viewTransitions;
		this.prerender = other.prerender;
		this.sitemap = other.sitemap;
		this.origin = other.origin;
		this.budgets = other.budgets;
		this.schedules = other.schedules;
		this.queueConsumers = other.queueConsumers;
		return changed;
	}

	/**
	 * Adds a job that runs on a schedule, outside any request. When it runs
	 * is a cron expression, with five fields (minute, hour, day of month,
	 * month, day of week) in UTC; days of the week are names (e.g.
	 * `MON-FRI`). The handler is a file whose default export is a
	 * `ScheduleHandler`, or the function itself:
	 *
	 * ```ts
	 * site.addSchedule("0 3 * * *", "./src/jobs/cleanup.ts");
	 * ```
	 *
	 * Schedules run in production and preview: on Node in the server's
	 * process, and on Cloudflare, Vercel and Netlify from the platform's own
	 * scheduler. Use `runSchedule` from `@torpor/build/test` to run one in a
	 * test.
	 */
	addSchedule(cron: string, handler: string | ScheduleHandler): void {
		parseCron(cron);
		this.schedules.push(typeof handler === "string" ? { cron, file: handler } : { cron, handler });
	}

	/**
	 * Adds a queue's consumer, which handles the messages sent with
	 * `queue.send(name, body)` from `@torpor/build/services`, one at a time and
	 * outside any request. A message whose consumer throws is retried. The
	 * consumer is a file whose default export is a `QueueHandler`, or the
	 * function itself:
	 *
	 * ```ts
	 * site.addQueue("emails", "./src/jobs/sendEmail.ts");
	 * ```
	 */
	addQueue<Body = unknown>(name: string, handler: string | QueueHandler<Body>): void {
		if (!/^[a-z0-9][a-z0-9-_]*$/i.test(name)) {
			throw new Error(
				`"${name}" isn't a valid queue name: use letters, numbers, - and _ (as Cloudflare does).`,
			);
		}
		if (this.queueConsumers.some((q) => q.name === name)) {
			throw new Error(`The "${name}" queue already has a consumer.`);
		}
		this.queueConsumers.push(
			typeof handler === "string" ? { name, file: handler } : { name, handler },
		);
	}

	/**
	 * Adds a file route, which can have a standard name (e.g. +page.ts) or any
	 * name if you pass the type
	 * @param path The route path
	 * @param file The file
	 * @param type The file type (if the file name is non-standard)
	 */
	addRouteFile(
		path: string,
		file: string,
		type?:
			| "+page"
			| "+page.server"
			| "+server"
			| "_layout"
			| "_layout.server"
			| "_hook"
			| "_hook.server"
			| "_error",
		subFolder?: string,
	): void {
		if (this.serverRuntime) return;
		let routePath = this.#routePath(fpath().join(path, type ?? fpath().basename(file)));
		let routeType = type ? this.#routeTypeFromString(type) : this.#routeType(file);
		if (subFolder !== undefined && !subFolder.startsWith("/")) {
			subFolder = "/" + subFolder;
		}
		this.routes.push({
			path: routePath,
			file,
			type: routeType,
			subFolder: subFolder,
		});
		this.#sortRoutes();
	}

	#routePath(file: string): string {
		let routePath = file
			.replace(/^\//, "")
			.replace(/(\.ts|\.js)$/, "")
			.replace(/_hook.server$/, "_hook/~server")
			.replace(/_layout.server$/, "_layout/~server")
			.replace(/\+page.server$/, "~server")
			.replace(/\+server$/, "")
			.replace(/\+page$/, "")
			.replace(/\/$/, "");
		return routePath.length > 0 ? `/${routePath}` : "/";
	}

	#routeType(file: string): RouteType {
		let routePath = file.replace(/^\//, "").replace(/(\.ts|\.js)$/, "");
		if (routePath.endsWith("+page")) {
			return PAGE_ROUTE;
		} else if (routePath.endsWith("+page.server")) {
			return PAGE_SERVER_ROUTE;
		} else if (routePath.endsWith("+server")) {
			return SERVER_ROUTE;
		} else if (routePath.endsWith("_layout")) {
			return LAYOUT_ROUTE;
		} else if (routePath.endsWith("_layout.server")) {
			return LAYOUT_SERVER_ROUTE;
		} else if (routePath.endsWith("_hook")) {
			return HOOK_ROUTE;
		} else if (routePath.endsWith("_hook.server")) {
			return HOOK_SERVER_ROUTE;
		} else if (routePath.endsWith("_error")) {
			return ERROR_ROUTE;
		}
		return -1;
	}

	#routeTypeFromString(
		type:
			| "+page"
			| "+page.server"
			| "+server"
			| "_layout"
			| "_layout.server"
			| "_hook"
			| "_hook.server"
			| "_error",
	) {
		switch (type) {
			case "+page":
				return PAGE_ROUTE;
			case "+page.server":
				return PAGE_SERVER_ROUTE;
			case "+server":
				return SERVER_ROUTE;
			case "_layout":
				return LAYOUT_ROUTE;
			case "_layout.server":
				return LAYOUT_SERVER_ROUTE;
			case "_hook":
				return HOOK_ROUTE;
			case "_hook.server":
				return HOOK_SERVER_ROUTE;
			case "_error":
				return ERROR_ROUTE;
		}
	}

	/**
	 * Adds a route in code, without needing the standard file naming
	 * conventions (+page.ts, +page.server.ts, etc). This is useful for small
	 * sites with one or two pages.
	 *
	 * Any combination of options may be provided; each maps to the
	 * corresponding file-route type:
	 *
	 * - `page` — a `+page` (`.torp` component or `.ts`/`.js` `PageEndPoint`)
	 * - `pageServer` — a `+page.server` (`PageServerEndPoint`, file or inline)
	 * - `server` — a `+server` HTTP endpoint (`ServerEndPoint`, file or inline)
	 * - `layout` — a `_layout` (`.torp` component or `.ts`/`.js` `PageEndPoint`)
	 * - `layoutServer` — a `_layout.server` (`PageServerEndPoint`, file or inline)
	 * - `hookServer` — a `_hook.server` (`ServerHook`, file or inline)
	 * - `error` — an `_error` page (`.torp` component or `.ts`/`.js` `PageEndPoint`)
	 *
	 * Options that need a component (`page`, `layout`, `error`) must be file
	 * paths so the component is included in the client bundle. Server-only
	 * options (`pageServer`, `server`, `layoutServer`, `hookServer`) accept
	 * either a file path or an inline object; inline server code is kept out
	 * of the client bundle automatically.
	 *
	 * @example
	 * // A page with an inline server action
	 * site.addRoute("/", {
	 *   page: "./src/Counter.torp",
	 *   pageServer: { actions: { set: async ({ request }) => ok() } },
	 * });
	 * @example
	 * // A JSON API endpoint
	 * site.addRoute("/api/time", {
	 *   server: { get: async () => ok({ time: Date.now() }) },
	 * });
	 * @example
	 * // A root layout, server hook, and error page
	 * site.addRoute("/", {
	 *   layout: "./src/Layout.torp",
	 *   hookServer: { enter: async (event) => {} },
	 *   error: "./src/ErrorPage.torp",
	 * });
	 *
	 * @param path The route path, e.g. `/` or `/about`
	 * @param options File paths and/or inline endpoints for the route
	 * @param subFolder An optional subFolder for grouping routes
	 */
	addRoute(
		path: string,
		options: {
			page?: string;
			pageServer?: string | AnyPageServerEndPoint;
			server?: string | AnyServerEndPoint;
			layout?: string;
			layoutServer?: string | AnyPageServerEndPoint;
			hookServer?: string | ServerHook;
			error?: string;
		},
		subFolder?: string,
	): void {
		let normalizedSubFolder = subFolder;
		if (normalizedSubFolder !== undefined && !normalizedSubFolder.startsWith("/")) {
			normalizedSubFolder = "/" + normalizedSubFolder;
		}

		// The base path with any trailing slash stripped, so that we can
		// append "/_layout", "/~server" etc. For the root "/" this is "".
		let base = path.replace(/\/$/, "");

		if (options.page !== undefined) {
			this.#pushRoute(path, PAGE_ROUTE, options.page, normalizedSubFolder);
		}
		if (options.pageServer !== undefined) {
			this.#pushRoute(
				`${base}/~server`,
				PAGE_SERVER_ROUTE,
				options.pageServer,
				normalizedSubFolder,
			);
		}
		if (options.server !== undefined) {
			this.#pushRoute(path, SERVER_ROUTE, options.server, normalizedSubFolder);
		}
		if (options.layout !== undefined) {
			this.#pushRoute(`${base}/_layout`, LAYOUT_ROUTE, options.layout, normalizedSubFolder);
		}
		if (options.layoutServer !== undefined) {
			this.#pushRoute(
				`${base}/_layout/~server`,
				LAYOUT_SERVER_ROUTE,
				options.layoutServer,
				normalizedSubFolder,
			);
		}
		if (options.hookServer !== undefined) {
			this.#pushRoute(
				`${base}/_hook/~server`,
				HOOK_SERVER_ROUTE,
				options.hookServer,
				normalizedSubFolder,
			);
		}
		if (options.error !== undefined) {
			this.#pushRoute(`${base}/_error`, ERROR_ROUTE, options.error, normalizedSubFolder);
		}

		this.#sortRoutes();
	}

	/**
	 * Pushes a single route entry, handling both file-path and inline-endpoint
	 * targets. File paths are resolved relative to the site root; inline
	 * endpoints are also stored in `inlineEndPoints` keyed by `"path:type"`
	 * so the manifest plugin can resolve them at build time.
	 *
	 * If a route with the same path and type was already added, it is
	 * replaced, so that running a plugin twice (config load and server
	 * startup) doesn't add duplicate routes.
	 */
	#pushRoute(
		routePath: string,
		type: RouteType,
		target: string | InlineEndPoint,
		subFolder?: string,
	): void {
		const index = this.routes.findIndex((r) => r.path === routePath && r.type === type);
		if (typeof target === "string") {
			// The server gets file routes from the manifest
			if (this.serverRuntime) return;
			let file = fpath().relative(this.root, fpath().resolve(this.root, target));
			if (index >= 0) {
				this.routes[index] = { path: routePath, file, type, subFolder };
			} else {
				this.routes.push({ path: routePath, file, type, subFolder });
			}
		} else {
			let key = `${routePath}:${type}`;
			this.inlineEndPoints[key] = target;
			if (index >= 0) {
				this.routes[index] = { path: routePath, endPoint: target, type, subFolder };
			} else {
				this.routes.push({ path: routePath, endPoint: target, type, subFolder });
			}
		}
	}

	#sortRoutes() {
		this.routes = this.routes.sort((a, b) => {
			// Sort [param]s after paths
			// There might be a quicker/easier way to do this
			for (let i = 0; i < Math.min(a.path.length, b.path.length); i++) {
				if (a.path[i] === "[" && b.path[i] !== "[") {
					return 1;
				} else if (b.path[i] === "[" && a.path[i] !== "[") {
					return -1;
				} else if (a.path[i] === b.path[i]) {
					// Keep going...
				} else {
					return a.path[i].localeCompare(b.path[i]);
				}
			}
			return a.path.length - b.path.length;
		});
	}
}

/**
 * Whether two route tables are equivalent for the purpose of deciding
 * whether a route-file change actually changed the router. Compares the
 * identifying fields of each route, in order.
 */
function routesEqual(a: Route[], b: Route[]): boolean {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) {
		const x = a[i];
		const y = b[i];
		if (
			x.path !== y.path ||
			x.type !== y.type ||
			x.file !== y.file ||
			x.subFolder !== y.subFolder
		) {
			return false;
		}
	}
	return true;
}
