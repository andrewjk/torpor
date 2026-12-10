import path from "node:path";
import { expect, test } from "vite-plus/test";
import configForServer, { adapterStubCode, importedNames } from "../src/run/configForServer";
import Site from "../src/site/Site";

const config = `
import { cloudflare, type CloudflareOptions } from "@torpor/adapter-cloudflare";
import node, { upgradePair as up } from "@torpor/adapter-node";
import type { Thing } from "@torpor/adapter-static";
import * as all from "@torpor/adapter-electron";
import { Site } from "@torpor/build";
`;

test("importedNames reads the names a file imports from a package", () => {
	expect(importedNames(config, "@torpor/adapter-cloudflare")).toEqual(["cloudflare"]);
	expect(importedNames(config, "@torpor/adapter-node")).toEqual(["upgradePair", "default"]);
	expect(importedNames(config, "@torpor/adapter-static")).toEqual([]);
	expect(importedNames(config, "@torpor/adapter-electron")).toEqual([]);
	expect(importedNames(config, "@torpor/adapter-other")).toEqual([]);
});

test("the adapter stand-in exports every imported name", () => {
	const code = adapterStubCode(["cloudflare", "default"]);
	expect(code).toContain("export default adapter;");
	expect(code).toContain("export const cloudflare = adapter;");
	expect(code).not.toMatch(/import/);
});

test("the adapter stand-in can be called and read, as configs use adapters", async () => {
	const code = adapterStubCode(["electron", "node"]);
	const stub = await import(`data:text/javascript,${encodeURIComponent(code)}`);
	// e.g. `site.adapter = electron({ window })`, or `node.serve`
	expect(() => stub.electron({ window: { width: 800 } })).not.toThrow();
	expect(() => new stub.electron()).not.toThrow();
	expect(typeof stub.node.serve).toBe("function");
	// Not a thenable, so awaiting it doesn't hang
	expect(await stub.electron({})).toBe(stub.electron);
});

function resolver(ssr: boolean) {
	const site = new Site();
	site.root = "/project";
	site.configFile = path.join("/project", "site.config.ts");
	const plugin = configForServer(site);
	return (source: string, importer: string) =>
		(plugin.resolveId as any).call({}, source, importer, { ssr });
}

test("only the config file's adapter and Site imports are swapped, in server code", () => {
	const resolve = resolver(true);
	const configFile = "/project/site.config.ts";
	expect(resolve("@torpor/adapter-cloudflare", configFile)).toBe(
		"\0torpor-adapter-stub:@torpor/adapter-cloudflare",
	);
	expect(resolve("@torpor/build", configFile)).toBe("\0torpor-server-site");
	// Other packages, and other files' imports, resolve as usual
	expect(resolve("@torpor/build/services", configFile)).toBeUndefined();
	expect(resolve("@torpor/adapter-node", "/project/src/routes/socket/+server.ts")).toBeUndefined();
	// And the client build never sees the config file, but just in case
	expect(resolver(false)("@torpor/adapter-cloudflare", configFile)).toBeUndefined();
});

test("the server's Site skips file routes, and keeps inline ones and jobs", async () => {
	const site = new Site();
	site.serverRuntime = true;
	await site.addRouteFolder("./does-not-exist");
	site.addRouteFile("/about", "src/routes/about/+page.ts");
	const get = () => new Response("ok");
	site.addRoute("/", { page: "src/Home.torp", server: { get } });
	site.addSchedule("0 3 * * *", () => {});
	site.addQueue("emails", () => {});

	expect(site.routes.map((r) => r.path)).toEqual(["/"]);
	expect(Object.values(site.inlineEndPoints)).toEqual([{ get }]);
	expect(site.schedules).toHaveLength(1);
	expect(site.queueConsumers).toHaveLength(1);
});
