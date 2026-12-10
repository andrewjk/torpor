import path from "node:path";
import { expect, test } from "vite-plus/test";
import serverImportGuard, { isServerOnlyFile } from "../src/run/serverImportGuard";
import { isServerFileName, isServerRoute } from "../src/site/serverOnly";
import Site from "../src/site/Site";
import { PAGE_ROUTE, PAGE_SERVER_ROUTE, SERVER_ROUTE } from "../src/types/RouteType";

const root = "/project";

function site(): Site {
	const site = new Site();
	site.root = root;
	site.addRoute("/posts", {
		page: "src/routes/posts/+page.ts",
		pageServer: "src/routes/posts/+page.server.ts",
	});
	// A code route's server file can be called anything
	site.addRoute("/api", { server: "src/api.ts" });
	return site;
}

/** Runs the guard's resolveId as Vite would, resolving `source` to `resolvedId`. */
async function resolve(source: string, importer: string, resolvedId: string, ssr = false) {
	const plugin = serverImportGuard(site());
	const errors: string[] = [];
	const context = {
		resolve: async () => ({ id: resolvedId }),
		error: (message: string) => {
			errors.push(message);
			throw new Error(message);
		},
	};
	let result: unknown;
	try {
		result = await (plugin.resolveId as any).call(context, source, importer, { ssr });
	} catch {
		// Reported in errors
	}
	return { result, errors };
}

test("server file names", () => {
	expect(isServerFileName("src/routes/+server.ts")).toBe(true);
	expect(isServerFileName("src/routes/+page.server.ts")).toBe(true);
	expect(isServerFileName("src/routes/_layout.server.js")).toBe(true);
	expect(isServerFileName("src/routes/_hook.server.ts")).toBe(true);
	expect(isServerFileName("src/lib/db.server.mts")).toBe(true);
	expect(isServerFileName("src/server.ts")).toBe(true);
	expect(isServerFileName("src/observer.ts")).toBe(false);
	expect(isServerFileName("src/routes/+page.ts")).toBe(false);
	expect(isServerFileName("src/server/index.ts")).toBe(false);
});

test("server routes are known by type, not just by name", () => {
	expect(isServerRoute({ type: PAGE_SERVER_ROUTE, file: "src/posts.ts" })).toBe(true);
	expect(isServerRoute({ type: SERVER_ROUTE, file: "src/api.ts" })).toBe(true);
	expect(isServerRoute({ type: PAGE_ROUTE, file: "src/routes/+page.ts" })).toBe(false);
	expect(isServerRoute({ type: PAGE_ROUTE, file: "src/routes/+page.server.ts" })).toBe(true);
});

test("isServerOnlyFile covers the site's server routes and *.server files", () => {
	const s = site();
	expect(isServerOnlyFile(s, path.join(root, "src/routes/posts/+page.server.ts"))).toBe(true);
	expect(isServerOnlyFile(s, path.join(root, "src/api.ts"))).toBe(true);
	expect(isServerOnlyFile(s, path.join(root, "src/lib/db.server.ts"))).toBe(true);
	expect(isServerOnlyFile(s, path.join(root, "src/routes/posts/+page.ts"))).toBe(false);
	expect(isServerOnlyFile(s, path.join(root, "src/routes/posts/search.ts"))).toBe(false);
	// Packages are left alone
	expect(isServerOnlyFile(s, path.join(root, "node_modules/lib/dist/x.server.js"))).toBe(false);
});

test("client code importing a server route fails with both file names", async () => {
	const { errors } = await resolve(
		"./+page.server",
		path.join(root, "src/routes/posts/+page.ts"),
		path.join(root, "src/routes/posts/+page.server.ts"),
	);
	expect(errors).toHaveLength(1);
	expect(errors[0]).toContain('"src/routes/posts/+page.ts"');
	expect(errors[0]).toContain('"src/routes/posts/+page.server.ts"');
});

test("client code importing a code route's server file fails", async () => {
	const { errors } = await resolve(
		"../api",
		path.join(root, "src/lib/client.ts"),
		path.join(root, "src/api.ts"),
	);
	expect(errors).toHaveLength(1);
});

test("client code importing a *.server file fails, query included", async () => {
	const { errors } = await resolve(
		"./db.server",
		path.join(root, "src/routes/Posts.torp"),
		path.join(root, "src/lib/db.server.ts?v=123"),
	);
	expect(errors).toHaveLength(1);
});

test("other imports resolve as usual", async () => {
	const { result, errors } = await resolve(
		"./search",
		path.join(root, "src/routes/posts/+page.ts"),
		path.join(root, "src/routes/posts/search.ts"),
	);
	expect(errors).toEqual([]);
	expect(result).toEqual({ id: path.join(root, "src/routes/posts/search.ts") });
});

test("server code may import server files", async () => {
	const { result, errors } = await resolve(
		"./db.server",
		path.join(root, "src/routes/posts/+page.server.ts"),
		path.join(root, "src/lib/db.server.ts"),
		true,
	);
	expect(errors).toEqual([]);
	expect(result).toBeNull();
});

test("the guard only runs in the client environment", () => {
	const plugin = serverImportGuard(site());
	const apply = plugin.applyToEnvironment as (environment: { name: string }) => boolean;
	expect(apply({ name: "client" })).toBe(true);
	expect(apply({ name: "ssr" })).toBe(false);
});

test("client code importing the services or a driver fails", async () => {
	for (const source of [
		"@torpor/build/services",
		"@torpor/driver-s3",
		"@torpor/driver-node/defaults",
	]) {
		const { errors } = await resolve(
			source,
			path.join(root, "src/routes/Posts.torp"),
			path.join(root, "node_modules/x/index.mjs"),
		);
		expect(errors).toHaveLength(1);
		expect(errors[0]).toContain(`"${source}"`);
		expect(errors[0]).toContain("server-only");
	}
});

test("server code may import the services", async () => {
	const { errors } = await resolve(
		"@torpor/build/services",
		path.join(root, "src/routes/posts/+page.server.ts"),
		path.join(root, "node_modules/x/index.mjs"),
		true,
	);
	expect(errors).toEqual([]);
});

test("schedules and queue consumers are server-only files", () => {
	const s = site();
	s.addSchedule("0 * * * *", "src/jobs/hourly.ts");
	s.addQueue("emails", "src/jobs/emails.ts");
	expect(isServerOnlyFile(s, path.join(root, "src/jobs/hourly.ts"))).toBe(true);
	expect(isServerOnlyFile(s, path.join(root, "src/jobs/emails.ts"))).toBe(true);
	expect(isServerOnlyFile(s, path.join(root, "src/jobs/shared.ts"))).toBe(false);
});
