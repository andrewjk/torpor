import path from "node:path";
import type { Plugin } from "vite";
import type Site from "../site/Site";
import { isServerFileName, isServerRoute } from "../site/serverOnly";

/**
 * Fails the client build (and shows an error in dev) when client code imports
 * a server-only file, which would bundle it -- with its database calls,
 * secrets and everything else it imports -- into the JavaScript sent to the
 * browser. Server-only files are the server routes (`+page.server.ts`,
 * `+server.ts`, `_layout.server.ts`, `_hook.server.ts`, and the files passed
 * as `pageServer` etc. to `addRoute`) and any other `*.server.ts` file.
 *
 * Type-only imports (`import type ... from "./+page.server"`) are removed
 * before modules are resolved, so they're fine.
 */
export default function serverImportGuard(site: Site): Plugin {
	return {
		name: "torpor-server-import-guard",
		enforce: "pre",
		applyToEnvironment: (environment) => environment.name === "client",
		async resolveId(source, importer, options) {
			if (!importer || options?.ssr || source.startsWith("\0")) return null;
			if (SERVER_ONLY_PACKAGES.test(source)) {
				this.error(
					`"${relative(site, importer.split("?")[0])}" imports "${source}", which is ` +
						`server-only (it uses the site's storage, database and other services). Use it ` +
						`in load functions, actions, +server endpoints and hooks instead.`,
				);
			}
			const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
			if (!resolved || resolved.external) return resolved;
			const file = resolved.id.split("?")[0];
			if (isServerOnlyFile(site, file)) {
				const from = relative(site, importer.split("?")[0]);
				const to = relative(site, file);
				this.error(
					`"${from}" imports the server-only file "${to}", which would put server code ` +
						`in the client bundle. Move what both need (e.g. a schema or a type) into ` +
						`a separate file and import it from there, or use \`import type\` for types.`,
				);
			}
			return resolved;
		},
	};
}

/** Packages that only work on the server: the services, their drivers, and the middleware. */
const SERVER_ONLY_PACKAGES = /^@torpor\/(build\/(services|middleware)|driver-[^/]+)(\/|$)/;

/**
 * Whether a resolved module is a server-only file of the site's: a server
 * route, a schedule or queue consumer, or a `*.server` file.
 */
export function isServerOnlyFile(site: Site, file: string): boolean {
	if (file.startsWith("\0") || file.includes("/node_modules/")) return false;
	const absolute = path.resolve(file);
	for (const route of site.routes) {
		if (route.file && isServerRoute(route) && path.resolve(site.root, route.file) === absolute) {
			return true;
		}
	}
	for (const job of [...site.schedules, ...site.queueConsumers]) {
		if (job.file && path.resolve(site.root, job.file) === absolute) return true;
	}
	return isServerFileName(file);
}

function relative(site: Site, file: string): string {
	return file.startsWith("\0") ? file : path.relative(site.root, file);
}
