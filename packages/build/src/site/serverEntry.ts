import manifest from "@torpor/build/manifest";
import { setJobs } from "../services/jobs.ts";
import Router from "./Router.ts";
import { type ServerLoad, createServerLoad } from "./serverHandlers.ts";

// Put adapter-specific functionality in the `adapter` property of
// globalThis for now

// Build the router from the Site object created by the user
export const router: Router = new Router();
router.addPages(manifest.routes);

//console.log(`routes:\n  ${router.routes.map((r) => r.path).join("\n  ")}`);

export const load: ServerLoad = createServerLoad(
	router,
	manifest.base,
	manifest.middleware ?? [],
	manifest.dev ?? false,
	manifest.preloads,
	{ i18n: manifest.i18n, origin: manifest.origin, csp: manifest.csp },
);

// The schedules and queue consumers, for the adapters to run: on Node in this
// process (`startSchedules`, and the memory queue calls `deliver`), on Cloudflare
// from the worker's `scheduled` and `queue` handlers
setJobs(manifest.jobs ?? { schedules: [], queues: [] });

export { deliver, runSchedule, scheduleCrons, startSchedules } from "../services/jobs.ts";

// For adapters that bundle the server for their platform, so that requests go
// through the same Server class as the rest of the bundle
export { default as Server } from "../server/Server.ts";
