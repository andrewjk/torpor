import { configDotenv } from "dotenv";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { serverError } from "../response.ts";
import Server from "../server/Server.ts";
import { normalizeBasePath } from "../site/basePath.ts";
import Site from "../site/Site";
import { assetHeaders } from "./assetHeaders.ts";
import prepareTemplate from "./prepareTemplate.ts";
import runBuild from "./runBuild";

export default async function runPreview(site: Site): Promise<void> {
	// Build the site
	await runBuild(site);

	const distFolder = site.outputFolder;
	const clientFolder = path.join(distFolder, "client");
	const serverFolder = path.join(distFolder, "server");

	// Read site.html if present, and find the client script file in /assets.
	// An endpoints-only site has no site.html, and no template is needed
	let template: string | undefined;
	const siteHtml = path.join(clientFolder, "site.html");
	if (existsSync(siteHtml)) {
		let clientScript = (await fs.readdir(path.join(clientFolder, "assets"))).find((f) =>
			f.startsWith("clientEntry-"),
		);
		if (!clientScript) {
			throw new Error("clientEntry.js not found");
		}
		clientScript = `/assets/${clientScript}`;

		template = await fs.readFile(siteHtml, "utf-8");

		// Prepare site.html so that we can just splice components into it
		template = prepareTemplate(template, clientScript);
	}

	// Configure the server
	const server = new Server();

	// Serve dist/client/assets statically, under the site's base path (the
	// URLs rendered pages and the client use). Hashed files are cached for a
	// year, since a deploy that changes one gives it a new name
	const base = normalizeBasePath(site.basePath);
	server.add(`${base}/assets/*`, async (ev) => {
		try {
			const url = new URL(ev.request.url);
			const file = path.join(clientFolder, url.pathname.slice(base.length));
			if (existsSync(file)) {
				const body = await fs.readFile(file);
				return new Response(body, { status: 200, headers: assetHeaders(file) });
			}
		} catch (e: any) {
			return failed(e);
		}
	});

	// Every request (GET, POST, etc) goes through loadEndPoint
	const serverScript = path.resolve(serverFolder, "serverEntry.js");
	server.add("*", async (ev) => {
		try {
			// Load the server entry
			const { load } = await import(serverScript);

			// Render the app HTML (or fetch server data etc) via serverEntry's
			// exported `load` function
			return await load(ev, template);
		} catch (e: any) {
			return failed(e);
		}
	});

	// Load environment variables from a `.env` file, with defaults if not set
	configDotenv();

	process.env.PROTOCOL ??= "http:";
	process.env.HOST ??= "localhost";
	process.env.PORT ??= "7059";

	// Serve the site. The server entry is imported from here, rather than by
	// the adapter, as the adapter is loaded through Vite with the config file
	await site.adapter.serve(server, site, {
		async startSchedules() {
			const { startSchedules } = await import(serverScript);
			startSchedules();
		},
	});
}

/**
 * The response for an error nothing else handled: it's logged here, and not
 * sent, as its details (file paths, a database's message) aren't for visitors.
 */
function failed(error: unknown): Response {
	console.error("[torpor] Unhandled error while responding:", error);
	return serverError();
}
