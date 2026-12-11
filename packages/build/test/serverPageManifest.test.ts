import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import manifest from "../src/site/manifest";
import isServerPage from "../src/site/serverPages";
import Site from "../src/site/Site";
import { PAGE_ROUTE } from "../src/types/RouteType";

const MODULE_ID = "@torpor/build/manifest";

let root = "";

beforeAll(async () => {
	root = await fs.mkdtemp(path.join(tmpdir(), "torpor-server-page-test-"));
	await fs.mkdir(path.join(root, "src/routes/post"), { recursive: true });
	await fs.writeFile(
		path.join(root, "src/routes/post/+page.ts"),
		`import component from "./Post.torp";\nexport default { component, render: "server" };`,
	);
	await fs.writeFile(
		path.join(root, "src/routes/+page.ts"),
		`import component from "./Home.torp";\nexport default { component };`,
	);
});

afterAll(async () => {
	if (root) await fs.rm(root, { recursive: true, force: true });
});

function buildSite(): Site {
	const site = new Site();
	site.root = root;
	site.addRoute("/", { page: "src/routes/+page.ts" });
	site.addRoute("/post", { page: "src/routes/post/+page.ts" });
	return site;
}

test("server pages are found by their endpoint's flag", () => {
	expect(isServerPage(root, { type: PAGE_ROUTE, file: "src/routes/post/+page.ts" })).toBe(true);
	expect(isServerPage(root, { type: PAGE_ROUTE, file: "src/routes/+page.ts" })).toBe(false);
	expect(isServerPage(root, { type: PAGE_ROUTE, endPoint: { render: "server" } })).toBe(true);
	expect(isServerPage(root, { type: PAGE_ROUTE, file: "src/routes/Missing.torp" })).toBe(false);
});

test("the client manifest leaves a server page's module out", async () => {
	const plugin = manifest(buildSite());
	const code = (await (plugin.load as any).call({}, MODULE_ID, {})) as string;
	const post = code.split("\n").find((line) => line.includes(`path: "/post"`))!;
	expect(post).toContain(`endPoint: () => Promise.resolve({ default: { render: "server" } })`);
	expect(post).toContain(`render: "server"`);
	expect(post).not.toContain("import(");
	const home = code.split("\n").find((line) => line.includes(`path: "/"`))!;
	expect(home).toContain("import(");
	expect(home).not.toContain("render");
});

test("the server manifest imports it, with the flag", async () => {
	const plugin = manifest(buildSite(), true);
	const code = (await (plugin.load as any).call({}, MODULE_ID, { ssr: true })) as string;
	const post = code.split("\n").find((line) => line.includes(`path: "/post"`))!;
	expect(post).toContain("import(");
	expect(post).toContain(`render: "server"`);
});

test("the client build builds each server page as a chunk, for its islands", () => {
	const emitted: unknown[] = [];
	(manifest(buildSite()).buildStart as any).call({
		emitFile: (file: unknown) => emitted.push(file),
	});
	expect(emitted).toEqual([{ type: "chunk", id: path.join(root, "src/routes/post/+page.ts") }]);

	// Not in dev, or for the server
	emitted.length = 0;
	(manifest(buildSite(), false, true).buildStart as any).call({
		emitFile: (file: unknown) => emitted.push(file),
	});
	(manifest(buildSite(), true).buildStart as any).call({
		emitFile: (file: unknown) => emitted.push(file),
	});
	expect(emitted).toEqual([]);
});
