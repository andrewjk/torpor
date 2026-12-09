import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vite-plus/test";
import { openApi } from "../src/openapi/plugin";
import manifest, { hasLoadExport } from "../src/site/manifest";
import Site from "../src/site/Site";
import { PAGE_ROUTE } from "../src/types/RouteType";

const MODULE_ID = "@torpor/build/manifest";

let tmpRoot = "";

beforeAll(async () => {
	tmpRoot = await fs.mkdtemp(path.join(tmpdir(), "torpor-build-manifest-test-"));
	await fs.mkdir(path.join(tmpRoot, "src/routes"), { recursive: true });
	await fs.mkdir(path.join(tmpRoot, "src/routes/about"), { recursive: true });
	await fs.mkdir(path.join(tmpRoot, "src/routes/inline"), { recursive: true });
	await fs.writeFile(path.join(tmpRoot, "src/routes/+page.ts"), "");
	await fs.writeFile(path.join(tmpRoot, "src/routes/about/+page.ts"), "");
	// NOTE: This file exports `load` as a property — the plugin reads it on
	// the client and checks for a `load` export/property to detect whether to
	// emit a stub
	await fs.writeFile(
		path.join(tmpRoot, "src/routes/about/+page.server.ts"),
		"export default { load: async () => undefined };",
	);
	await fs.writeFile(path.join(tmpRoot, "src/routes/inline/+page.ts"), "");
});

afterAll(async () => {
	if (tmpRoot) await fs.rm(tmpRoot, { recursive: true, force: true });
});

function buildSite(): Site {
	const site = new Site();
	site.root = tmpRoot;
	site.addRoute("/", { page: "src/routes/+page.ts" });
	site.addRoute("/about", {
		page: "src/routes/about/+page.ts",
		pageServer: "src/routes/about/+page.server.ts",
	});
	site.addRoute("/inline", {
		page: "src/routes/inline/+page.ts",
		pageServer: { load: async () => undefined },
	});
	return site;
}

describe("manifest plugin", () => {
	test("returns the manifest module id as resolveId", async () => {
		const plugin = manifest(buildSite());
		const result = (plugin.resolveId as any).handler.call({}, MODULE_ID);
		expect(result).toBe(MODULE_ID);
	});

	test("resolveId returns undefined for unrelated ids", async () => {
		const plugin = manifest(buildSite());
		const result = (plugin.resolveId as any).handler.call({}, "some-other-id");
		expect(result).toBeUndefined();
	});

	test("client build: generates a virtual module with routes", async () => {
		const site = buildSite();
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).toContain("export default");
		expect(code).toContain("routes: [");
		// Each non-server route file appears as an import
		expect(code).toContain(`"${path.join(site.root, "src/routes/+page.ts")}"`);
		expect(code).toContain(`"${path.join(site.root, "src/routes/about/+page.ts")}"`);
	});

	test("client build: provides a `load` stub constant", async () => {
		const site = buildSite();
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).toContain("const load = { default: { load: true } };");
	});

	test("client build: server.ts files with a `load` export are stubbed", async () => {
		const site = buildSite();
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		// Our /about/+page.server.ts exports `load`
		expect(code).toContain(`path: "/about/~server", type: 1, endPoint: () => load`);
	});

	test("client build: a code route's server file is never imported, whatever its name", async () => {
		await fs.writeFile(
			path.join(tmpRoot, "src/posts-data.ts"),
			"export default { load: async () => undefined };",
		);
		const site = buildSite();
		site.addRoute("/posts", { page: "src/routes/+page.ts", pageServer: "src/posts-data.ts" });
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).not.toContain("posts-data");
		expect(code).toContain(`path: "/posts/~server", type: 1, endPoint: () => load`);
	});

	test("server build (ssr): includes server.ts files as imports", async () => {
		const site = buildSite();
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		expect(code).toContain(`"${path.join(site.root, "src/routes/about/+page.server.ts")}"`);
		expect(code).toContain(`"${path.join(site.root, "src/routes/about/+page.ts")}"`);
		// On the server, no `const load = ...` stub is emitted
		expect(code).not.toContain("const load = { default: { load: true } };");
	});

	test("server build (ssr): route imports are processable by the bundler", async () => {
		const site = buildSite();
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		// Route imports must NOT be marked `@vite-ignore`: in a production
		// build that leaves raw source paths in the bundle, which plain Node
		// (`tb --preview` via the node adapter) and wrangler can't load --
		// they need to be bundled into chunks with rewritten relative imports
		expect(code).not.toContain("@vite-ignore");
		expect(code).toContain(`import("${path.join(site.root, "src/routes/+page.ts")}")`);
	});

	test("server build (ssr) without ssr option: behaves like client", async () => {
		const site = buildSite();
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		// Not SSR -> client mode -> server.ts not imported
		expect(code).not.toContain(`"${path.join(site.root, "src/routes/about/+page.server.ts")}")`);
	});

	test("inline endpoints: server build imports the config file", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		expect(code).toContain(`import __site from "${site.configFile}"`);
		// The inline endpoint should be resolved via __site.inlineEndPoints
		expect(code).toMatch(/inlineEndPoints\[/);
	});

	test("inline endpoints: client build does NOT import the config file", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).not.toContain("import __site");
	});

	test("wraps .torp files as PageEndPoint on the server", async () => {
		const torpPath = path.join(tmpRoot, "src/routes/+page.torp");
		await fs.writeFile(torpPath, "");
		const site = new Site();
		site.root = tmpRoot;
		site.addRoute("/", { page: "src/routes/+page.torp" });
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		expect(code).toMatch(
			/\.torp"\)\.then\(\(m\) => \(\{ default: \{ component: m\.default \} \}\)\)/,
		);
	});

	test("emits subFolder information", async () => {
		const site = new Site();
		site.root = tmpRoot;
		site.addRoute("/api/posts/[id]", { page: "src/api/posts/[id]/+page.ts" }, "api");
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).toContain('subFolder: "/api"');
	});

	test("view transitions are opt-in and default to false", async () => {
		const site = buildSite();
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).toContain("viewTransitions: false");
	});

	test("view transitions: emits true when the site opts in", async () => {
		const site = buildSite();
		site.viewTransitions = true;
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).toContain("viewTransitions: true");
	});

	test("route types are emitted as numeric constants", async () => {
		const site = new Site();
		site.root = tmpRoot;
		site.addRoute("/", { page: "src/routes/+page.ts" });
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).toContain(`type: ${PAGE_ROUTE}`);
	});

	test("server build: emits the plugin execution loop when plugins are set", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		site.plugins = [async () => {}];
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		expect(code).toContain(`import __site from "${site.configFile}"`);
		expect(code).toContain("for (const __plugin of __site.plugins ?? [])");
		expect(code).toContain("await __plugin(__site)");
	});

	test("server build: imports the config file when only plugins are set", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		site.plugins = [() => {}];
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		expect(code).toContain(`import __site from "${site.configFile}"`);
	});

	test("client build: does not emit the plugin execution loop", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		site.plugins = [() => {}];
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).not.toContain("__plugin");
		expect(code).not.toContain("import __site");
	});

	test("server build: hands the env schema to @torpor/build/env", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		site.env = {
			"~standard": {
				version: 1,
				vendor: "test",
				validate: () => ({ value: {} }),
			},
		};
		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		expect(code).toContain(`import __site from "${site.configFile}"`);
		expect(code).toContain('from "@torpor/build/env"');
		expect(code).toContain("setEnvSchema(__site.env)");
	});

	test("client build: does not emit the env schema glue", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		site.env = {
			"~standard": {
				version: 1,
				vendor: "test",
				validate: () => ({ value: {} }),
			},
		};
		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).not.toContain("@torpor/build/env");
		expect(code).not.toContain("import __site");
	});

	test("server build: emits the OpenAPI document endpoint when the plugin is configured", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		site.addRoute("/api/posts/[id]", {
			server: { get: async () => undefined },
		});
		await openApi({ path: "/openapi.json", toJsonSchema: (s) => s as any })(site);

		const plugin = manifest(site, true);
		const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
		expect(code).toContain('from "@torpor/build/openapi"');
		// The document route hands the request to the handler (so an `extend`
		// hook can build the document from it), and the handler reads the
		// plugin's options at runtime
		expect(code).toContain("const __openApiGet = createOpenApiHandler(");
		expect(code).toContain("() => __site.pluginState.get(OPEN_API_STATE_KEY)");
		expect(code).toContain("__openApiRoutes");
		// Inline endpoints are loaded via __site
		expect(code).toContain(
			'"/api/posts/[id]": () => Promise.resolve({ default: __site.inlineEndPoints',
		);
		// The document route is appended to the routes list
		expect(code).toContain(`path: "/openapi.json", type: 3`);
		expect(code).toContain("get: __openApiGet");
	});

	test("client build: does not emit the OpenAPI document endpoint", async () => {
		const site = buildSite();
		site.configFile = path.join(site.root, "site.config.ts");
		await openApi({ toJsonSchema: (s) => s as any })(site);

		const plugin = manifest(site, false);
		const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
		expect(code).not.toContain("__openApi");
		expect(code).not.toContain("@torpor/build/openapi");
	});
});

describe("hasLoadExport", () => {
	test("detects `load` as a property on the default export", async () => {
		expect(hasLoadExport("export default { load: async () => undefined };")).toBe(true);
	});

	test("detects `load` as a method on the default export", async () => {
		expect(hasLoadExport("export default { load() { return 1; } };")).toBe(true);
	});

	test("detects `export const load`", async () => {
		expect(hasLoadExport("export const load = async () => undefined;")).toBe(true);
	});

	test("detects `export function load`", async () => {
		expect(hasLoadExport("export function load() { return 1; }")).toBe(true);
	});

	test("detects `export async function load`", async () => {
		expect(hasLoadExport("export async function load() { return 1; }")).toBe(true);
	});

	test("returns false when there is no load export", async () => {
		expect(hasLoadExport("export default { actions: {} };")).toBe(false);
	});

	test("does not match `load:` appearing in a comment", async () => {
		expect(hasLoadExport("// this calls load: somewhere\nexport default { actions: {} };")).toBe(
			false,
		);
	});
});
