import { promises as fs } from "node:fs";
import { type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vite-plus/test";
import { type BuildResult, Site } from "@torpor/build";
import { createStaticServer, resolveFile, staticSite } from "../src";

let root = "";
let client = "";

beforeAll(async () => {
	root = await fs.mkdtemp(path.join(tmpdir(), "torpor-adapter-static-"));
	client = path.join(root, "dist", "client");
	await fs.mkdir(path.join(client, "about"), { recursive: true });
	await fs.mkdir(path.join(client, "assets"), { recursive: true });
	await fs.writeFile(path.join(client, "index.html"), "<p>home</p>");
	await fs.writeFile(path.join(client, "about", "index.html"), "<p>about</p>");
	await fs.writeFile(path.join(client, "about", "~server.json"), '{"loads":[]}');
	await fs.writeFile(path.join(client, "assets", "app.js"), "console.log(1)");
	await fs.writeFile(path.join(client, "404.html"), "<p>not found</p>");
});

afterAll(async () => {
	if (root) await fs.rm(root, { recursive: true, force: true });
});

const clean: BuildResult = { prerendered: ["/"], notPrerendered: [], endpoints: [], actions: [] };
const problems: BuildResult = {
	prerendered: ["/"],
	notPrerendered: [{ path: "/admin", reason: "prerender is off" }],
	endpoints: ["/api/time"],
	actions: ["/contact"],
};

function siteAt(folder: string): Site {
	const site = new Site();
	site.root = folder;
	return site;
}

describe("staticSite", () => {
	test("asks the build for static output", () => {
		expect(staticSite().static).toBe(true);
	});

	test("removes the html template and build manifests after the build", async () => {
		await fs.writeFile(path.join(client, "site.html"), "<html></html>");
		await fs.mkdir(path.join(client, ".vite"), { recursive: true });
		await fs.writeFile(path.join(client, ".vite", "manifest.json"), "{}");
		const log = vi.spyOn(console, "log").mockImplementation(() => {});
		await staticSite().postbuild!(siteAt(root), clean);
		log.mockRestore();
		await expect(fs.stat(path.join(client, "site.html"))).rejects.toThrow();
		await expect(fs.stat(path.join(client, ".vite"))).rejects.toThrow();
	});

	test("fails the build when part of the site needs a server", async () => {
		await expect(staticSite().postbuild!(siteAt(root), problems)).rejects.toThrow(
			/wasn't prerendered \(prerender is off\)[\s\S]*"\/api\/time" needs a server[\s\S]*"\/contact" has form actions/,
		);
	});

	test("only warns about them when strict is off", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const log = vi.spyOn(console, "log").mockImplementation(() => {});
		await staticSite({ strict: false }).postbuild!(siteAt(root), problems);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('The page "/admin"'));
		warn.mockRestore();
		log.mockRestore();
	});
});

describe("resolveFile", () => {
	test("finds files and folder index pages", async () => {
		expect(await resolveFile(client, "/")).toBe(path.join(client, "index.html"));
		expect(await resolveFile(client, "/about")).toBe(path.join(client, "about", "index.html"));
		expect(await resolveFile(client, "/about/")).toBe(path.join(client, "about", "index.html"));
		expect(await resolveFile(client, "/about/~server.json")).toBe(
			path.join(client, "about", "~server.json"),
		);
		expect(await resolveFile(client, "/nope")).toBeUndefined();
	});

	test("doesn't leave the folder", async () => {
		expect(await resolveFile(client, "/../../etc/passwd")).toBeUndefined();
		expect(await resolveFile(client, "/%2e%2e/%2e%2e/etc/passwd")).toBeUndefined();
	});
});

describe("createStaticServer", () => {
	async function withServer(
		basePath: string,
		fn: (origin: string) => Promise<void>,
	): Promise<void> {
		const server = createStaticServer(client, basePath);
		await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
		const { port } = server.address() as AddressInfo;
		try {
			await fn(`http://127.0.0.1:${port}`);
		} finally {
			await new Promise((resolve) => server.close(resolve));
		}
	}

	test("serves pages, data and assets with their content types", async () => {
		await withServer("", async (origin) => {
			const page = await fetch(`${origin}/about`);
			expect(page.status).toBe(200);
			expect(page.headers.get("Content-Type")).toContain("text/html");
			expect(await page.text()).toBe("<p>about</p>");

			const data = await fetch(`${origin}/about/~server.json`);
			expect(data.headers.get("Content-Type")).toContain("application/json");

			const script = await fetch(`${origin}/assets/app.js`);
			expect(script.headers.get("Content-Type")).toContain("text/javascript");
		});
	});

	test("serves 404.html for anything else", async () => {
		await withServer("", async (origin) => {
			const res = await fetch(`${origin}/nope`);
			expect(res.status).toBe(404);
			expect(await res.text()).toBe("<p>not found</p>");
		});
	});

	test("strips the base path", async () => {
		await withServer("/app", async (origin) => {
			expect(await (await fetch(`${origin}/app/about`)).text()).toBe("<p>about</p>");
			expect(await (await fetch(`${origin}/app`)).text()).toBe("<p>home</p>");
			expect((await fetch(`${origin}/about`)).status).toBe(404);
		});
	});
});
