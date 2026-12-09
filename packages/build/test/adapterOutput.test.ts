import { existsSync, mkdtempSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { copyClientOutput, readTemplate } from "../src/run/adapterOutput";
import Site from "../src/site/Site";

async function siteWithClientOutput(): Promise<Site> {
	const root = mkdtempSync(path.join(os.tmpdir(), "torpor-adapter-output-"));
	const client = path.join(root, "dist", "client");
	await fs.mkdir(path.join(client, "assets"), { recursive: true });
	await fs.mkdir(path.join(client, "about"), { recursive: true });
	await fs.mkdir(path.join(client, ".vite"), { recursive: true });
	await fs.writeFile(path.join(client, "assets", "clientEntry-abc.js"), "");
	await fs.writeFile(
		path.join(client, "site.html"),
		'<html><head></head><body><div id="app" ></div></body></html>',
	);
	await fs.writeFile(path.join(client, "index.html"), "home");
	await fs.writeFile(path.join(client, "about", "index.html"), "about");
	await fs.writeFile(path.join(client, "about", "~server.json"), "{}");
	await fs.writeFile(path.join(client, "robots.txt"), "");
	const site = new Site();
	site.root = root;
	return site;
}

test("client output is copied, with its prerendered pages", async () => {
	const site = await siteWithClientOutput();
	const out = path.join(site.root, "out");
	const pages = await copyClientOutput(site, out);
	expect(pages.sort()).toEqual(["about/index.html", "index.html"]);
	expect(existsSync(path.join(out, "assets", "clientEntry-abc.js"))).toBe(true);
	expect(existsSync(path.join(out, "about", "~server.json"))).toBe(true);
	expect(existsSync(path.join(out, "robots.txt"))).toBe(true);
	expect(existsSync(path.join(out, "site.html"))).toBe(false);
	expect(existsSync(path.join(out, ".vite"))).toBe(false);
});

test("client output goes under the base path", async () => {
	const site = await siteWithClientOutput();
	site.basePath = "/app";
	const out = path.join(site.root, "out");
	const pages = await copyClientOutput(site, out);
	expect(pages.sort()).toEqual(["app/about/index.html", "app/index.html"]);
	expect(existsSync(path.join(out, "app", "assets", "clientEntry-abc.js"))).toBe(true);
	const template = await readTemplate(site);
	expect(template).toContain('src="/app/assets/clientEntry-abc.js"');
	expect(template).toContain("%COMPONENT_BODY%");
});
