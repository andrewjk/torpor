import type { Plugin } from "vite";
import Server from "../server/Server";
import Site from "../site/Site";
import type BuildResult from "./BuildResult";

/** What an adapter can do in the process that serves the built output. */
export interface ServeRuntime {
	/**
	 * Runs the site's schedules on time in this process, for platforms
	 * without schedulers of their own (e.g. Node)
	 */
	startSchedules(): Promise<void>;
}

export default interface Adapter {
	/**
	 * Set by adapters that deploy the build as static files (e.g.
	 * `@torpor/adapter-static`). Every page is prerendered unless it (or
	 * `site.prerender`) says otherwise, each prerendered page gets a
	 * `~server.json` data file for client-side navigation, and the client
	 * reads those files instead of requesting data from a server.
	 */
	static?: boolean;
	prebuild?: (site: Site) => Promise<void> | void;
	postbuild?: (site: Site, result: BuildResult) => Promise<void> | void;
	/**
	 * Vite plugin(s) used to drive dev mode. The adapter owns where server code
	 * runs (e.g. the default Node runtime, or workerd via miniflare) and how
	 * requests reach it. When omitted, the framework's default Node-runtime dev
	 * plugin is used.
	 */
	dev?: (site: Site) => Plugin | Plugin[] | void;
	/**
	 * Serve the built output (preview). Receives a torpor Server configured to
	 * load the built server entry, and the runtime's hooks for running in the
	 * serving process (e.g. `startSchedules` on Node).
	 */
	serve: (server: Server, site: Site, runtime?: ServeRuntime) => void | Promise<void>;
	/**
	 * A module whose default export is the adapter's default drivers (a
	 * `Drivers` object), for the services a site doesn't set itself: an
	 * absolute path or a package specifier the site can resolve. It's
	 * imported into the server bundle on its own, so the adapter's build code
	 * stays out of it.
	 */
	drivers?: string;
}
