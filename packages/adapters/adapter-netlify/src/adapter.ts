import { node } from "@torpor/adapter-node";
import { type Adapter, Site } from "@torpor/build";
import { bundleServer, copyClientOutput } from "@torpor/build/run";
import { promises as fs } from "node:fs";
import path from "node:path";

/** The prefix of the function files the adapter writes. */
const PREFIX = "torpor-";

export default {
	postbuild,
	// Preview the build on Node, which Netlify's functions run on too
	serve: node.serve,
} satisfies Adapter as Adapter;

/**
 * Writes the build for Netlify: the client files in `<output>/netlify/static`
 * (the site's publish directory), the server in one bundle, and functions in
 * `.netlify/v1/functions` (https://docs.netlify.com/build/frameworks/frameworks-api/)
 * that serve requests through it, and run each cron schedule.
 */
async function postbuild(site: Site): Promise<void> {
	const output = path.join(site.outputFolder, "netlify");
	const functionsFolder = path.join(site.root, ".netlify", "v1", "functions");
	await fs.rm(output, { recursive: true, force: true });
	await clearFunctions(functionsFolder);

	if (site.queueConsumers.length) {
		console.warn(
			"@torpor/adapter-netlify: Netlify has no queue consumers for torpor sites yet, " +
				"so the site's queues (site.addQueue) won't be delivered",
		);
	}

	// Client files and prerendered pages, with hashed assets cached for a year
	const staticFolder = path.join(output, "static");
	await copyClientOutput(site, staticFolder);
	await fs.writeFile(path.join(staticFolder, "_headers"), assetHeaders(site));

	// The server, which the functions import (Netlify bundles each function
	// with what it imports)
	const serverFile = path.join(output, "server", "server.mjs");
	await bundleServer(site, { entry: SERVER_ENTRY, outFile: serverFile });

	await fs.mkdir(functionsFolder, { recursive: true });
	const server = relativeImport(functionsFolder, serverFile);
	await fs.writeFile(path.join(functionsFolder, `${PREFIX}server.mjs`), serverFunction(server));
	const schedules = [...new Set(site.crons.map((job) => job.schedule))];
	for (const [i, schedule] of schedules.entries()) {
		await fs.writeFile(
			path.join(functionsFolder, `${PREFIX}cron-${i}.mjs`),
			cronFunction(server, schedule),
		);
	}
}

/** Removes the functions an earlier build wrote, and only those. */
async function clearFunctions(folder: string): Promise<void> {
	let files: string[];
	try {
		files = await fs.readdir(folder);
	} catch {
		return;
	}
	for (const file of files) {
		if (file.startsWith(PREFIX)) await fs.rm(path.join(folder, file), { force: true });
	}
}

export function assetHeaders(site: Site): string {
	const base = (site.basePath ?? "").replace(/\/+$/, "");
	return `${base}/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`;
}

const SERVER_ENTRY = `
import { Server, load, runCron } from "torpor:server";
import template from "torpor:template";

const server = new Server();
server.add("*", async (ev) => {
	try {
		return await load(ev, template);
	} catch (e) {
		console.error("ERROR:", e);
		return new Response(null, { status: 500 });
	}
});

export async function handle(request, context) {
	// The context has e.g. the client's address (context.ip) and geolocation
	globalThis.adapter = { env: process.env, context };
	return server.fetch(request);
}

export async function scheduled(schedule) {
	globalThis.adapter = { env: process.env };
	await runCron(schedule, new Date());
}
`;

/** Every request that isn't for a static file goes to the server. */
export function serverFunction(server: string): string {
	return `import { handle } from ${JSON.stringify(server)};

export default handle;

export const config = {
	path: "/*",
	preferStatic: true,
	name: "Torpor server",
	generator: "@torpor/adapter-netlify",
};
`;
}

/** A scheduled function for each cron schedule (in UTC, as torpor's are). */
export function cronFunction(server: string, schedule: string): string {
	return `import { scheduled } from ${JSON.stringify(server)};

export default async () => {
	await scheduled(${JSON.stringify(schedule)});
};

export const config = {
	schedule: ${JSON.stringify(schedule)},
	name: ${JSON.stringify(`Torpor cron (${schedule})`)},
	generator: "@torpor/adapter-netlify",
};
`;
}

function relativeImport(from: string, file: string): string {
	const relative = path.relative(from, file).split(path.sep).join("/");
	return relative.startsWith(".") ? relative : `./${relative}`;
}
