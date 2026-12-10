import { node } from "@torpor/adapter-node";
import { type Adapter, Site } from "@torpor/build";
import { bundleServer, copyClientOutput } from "@torpor/build/run";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface VercelOptions {
	/** The Node.js runtime (default `nodejs22.x`) */
	runtime?: string;
	/** The function's memory, in MB */
	memory?: number;
	/** The most seconds a request can take */
	maxDuration?: number;
	/** The regions to run the function in, e.g. `["iad1"]` */
	regions?: string[];
}

/** The path that Vercel's cron jobs call, with the schedule's index. */
export const SCHEDULE_PATH = "/__torpor/schedule/";

/**
 * Makes a Vercel adapter with options for its function. `vercel` is one with
 * the defaults.
 */
export function vercelAdapter(options: VercelOptions = {}): Adapter {
	return {
		postbuild: (site: Site) => postbuild(site, options),
		// Preview the build on Node, which Vercel's functions run on too
		serve: node.serve,
	};
}

export default vercelAdapter() satisfies Adapter as Adapter;

/**
 * Writes the build into `.vercel/output`, in Vercel's Build Output API layout
 * (https://vercel.com/docs/build-output-api): the client files in `static/`,
 * served first, and one function for everything else.
 */
async function postbuild(site: Site, options: VercelOptions): Promise<void> {
	const output = path.join(site.root, ".vercel", "output");
	await fs.rm(output, { recursive: true, force: true });

	if (site.queueConsumers.length) {
		console.warn(
			"@torpor/adapter-vercel: Vercel has no queue consumers for torpor sites yet, " +
				"so the site's queues (site.addQueue) won't be delivered",
		);
	}

	// Client files and prerendered pages
	const pages = await copyClientOutput(site, path.join(output, "static"));

	// The function
	const schedules = [...new Set(site.schedules.map((job) => job.cron))];
	const functionFolder = path.join(output, "functions", "index.func");
	await bundleServer(site, {
		entry: functionEntry(schedules),
		outFile: path.join(functionFolder, "index.mjs"),
	});
	await writeJson(path.join(functionFolder, ".vc-config.json"), {
		runtime: options.runtime ?? "nodejs22.x",
		handler: "index.mjs",
		launcherType: "Nodejs",
		shouldAddHelpers: false,
		supportsResponseStreaming: true,
		...(options.memory ? { memory: options.memory } : {}),
		...(options.maxDuration ? { maxDuration: options.maxDuration } : {}),
		...(options.regions ? { regions: options.regions } : {}),
	});

	await writeJson(path.join(output, "config.json"), vercelConfig(site, pages, schedules));
}

/**
 * The deployment's config: hashed assets are cached for a year, files are
 * served before the function, and prerendered pages are served at their
 * paths (`about/index.html` at `/about`).
 */
export function vercelConfig(site: Site, pages: string[], schedules: string[]): object {
	const base = (site.basePath ?? "").replace(/\/+$/, "");
	const overrides: Record<string, { path: string }> = {};
	for (const page of pages) {
		const at = page.replace(/\/?index\.html$/, "");
		if (at) overrides[page] = { path: at };
	}
	return {
		version: 3,
		routes: [
			{
				src: `^${escapeRegex(base)}/assets/(.*)$`,
				headers: { "Cache-Control": "public, max-age=31536000, immutable" },
				continue: true,
			},
			{ handle: "filesystem" },
			{ src: "/(.*)", dest: "/index" },
		],
		overrides,
		...(schedules.length
			? { crons: schedules.map((schedule, i) => ({ path: `${SCHEDULE_PATH}${i}`, schedule })) }
			: {}),
	};
}

/** The function's entry, which serves requests and runs schedules. */
export function functionEntry(schedules: string[]): string {
	const nodeAdapter = fileURLToPath(import.meta.resolve("@torpor/adapter-node"));
	return `
import { createHash, timingSafeEqual } from "node:crypto";
import { createFetchHandler } from ${JSON.stringify(nodeAdapter)};
import { Server, load, runSchedule } from "torpor:server";
import template from "torpor:template";

const schedules = ${JSON.stringify(schedules)};

globalThis.adapter = { env: process.env };

const server = new Server();
server.add("*", async (ev) => {
	try {
		return await load(ev, template);
	} catch (e) {
		console.error("ERROR:", e);
		return new Response(null, { status: 500 });
	}
});

// Vercel's cron jobs call ${SCHEDULE_PATH}<index>, with the CRON_SECRET
// environment variable as a bearer token. Without one, anyone could run them
async function runScheduled(request, index) {
	const cron = schedules[index];
	if (cron === undefined) return new Response(null, { status: 404 });
	const secret = process.env.CRON_SECRET;
	if (!secret) {
		console.error("ERROR: set the CRON_SECRET environment variable to run schedules");
		return new Response(null, { status: 500 });
	}
	// (Compared by their digests, in a time that doesn't give the secret away)
	const digest = (value) => createHash("sha256").update(value).digest();
	const sent = request.headers.get("Authorization") ?? "";
	if (!timingSafeEqual(digest(sent), digest("Bearer " + secret))) {
		return new Response(null, { status: 401 });
	}
	await runSchedule(cron, new Date());
	return new Response(null, { status: 204 });
}

// Vercel serves the function over https, but hands it requests over http:
// their urls need the public protocol, for the site's own origin to match
// (e.g. when a form is posted)
export default createFetchHandler(
	async (request) => {
		const pathname = new URL(request.url).pathname;
		if (pathname.startsWith(${JSON.stringify(SCHEDULE_PATH)})) {
			return runScheduled(request, Number(pathname.slice(${SCHEDULE_PATH.length})));
		}
		return server.fetch(request);
	},
	{ protocol: process.env.VERCEL_ENV === "development" ? undefined : "https" },
);
`;
}

function escapeRegex(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function writeJson(file: string, value: object): Promise<void> {
	await fs.mkdir(path.dirname(file), { recursive: true });
	await fs.writeFile(file, JSON.stringify(value, null, "\t") + "\n");
}
