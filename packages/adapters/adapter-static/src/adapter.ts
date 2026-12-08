import { type Adapter, type BuildResult, type Site } from "@torpor/build";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { createStaticServer } from "./serveStatic";
import serverProblems from "./serverProblems";
import type { StaticOptions } from "./types";

/**
 * A @torpor/build adapter that deploys a site as static files.
 *
 * Every page is prerendered (unless it sets `prerender: false`), along with
 * a `~server.json` file holding its data for client-side navigation and the
 * error page as `404.html` and `500.html`. The result in `dist/client` can be
 * served by any static host (GitHub Pages, Netlify, S3, nginx etc). The build
 * fails if anything needs a server, unless `strict` is `false`.
 *
 * ```ts
 * import { staticSite } from "@torpor/adapter-static";
 *
 * site.adapter = staticSite();
 * ```
 */
export default function staticSite(options: StaticOptions = {}): Adapter {
	return {
		static: true,
		postbuild: (site: Site, result: BuildResult) => postbuild(site, result, options),
		serve: (_server, site: Site) => serve(site),
	};
}

async function postbuild(site: Site, result: BuildResult, options: StaticOptions): Promise<void> {
	const clientFolder = path.join(site.outputFolder, "client");

	const problems = serverProblems(result);
	if (problems.length > 0) {
		const list = problems.map((p) => `  - ${p}`).join("\n");
		if (options.strict ?? true) {
			throw new Error(
				`The site can't be deployed as static files:\n${list}\n` +
					`Prerender those pages and remove the endpoints and actions, or set ` +
					`\`strict: false\` on the adapter to build anyway.`,
			);
		}
		console.warn(`[torpor] These parts of the site won't work on a static host:\n${list}`);
	}

	// The html template and Vite's build manifests have served their purpose,
	// and shouldn't be deployed with the site
	await fs.rm(path.join(clientFolder, "site.html"), { force: true });
	await fs.rm(path.join(clientFolder, ".vite"), { recursive: true, force: true });

	const shown = path.relative(process.cwd(), clientFolder) || ".";
	console.log(`[torpor] Static site written to ${shown}`);
}

function serve(site: Site): void {
	const clientFolder = path.join(site.outputFolder, "client");
	if (!existsSync(clientFolder)) {
		throw new Error(`No static site found at ${clientFolder}. Run \`tb --build\` first.`);
	}

	process.env.HOST ??= "localhost";
	process.env.PORT ??= "7059";
	const basePath = normalizeBasePath(site.basePath);
	const url = `http://${process.env.HOST}:${process.env.PORT}${basePath}`;
	createStaticServer(clientFolder, basePath).listen(
		parseInt(process.env.PORT),
		process.env.HOST,
		() => console.log(`\nServing the static site at ${url}\n`),
	);
}

/** Matches @torpor/build's base path handling: `/app/` becomes `/app`, `/` becomes "". */
function normalizeBasePath(value: string | undefined): string {
	const trimmed = (value ?? "").trim().replace(/\/+$/, "");
	return trimmed === "" ? "" : trimmed.startsWith("/") ? trimmed : "/" + trimmed;
}
