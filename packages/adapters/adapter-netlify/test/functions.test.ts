import { Site } from "@torpor/build";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import { assetHeaders, scheduleFunction, serverFunction, writeHeaders } from "../src/adapter";

test("the server function takes every path that isn't a file", () => {
	const source = serverFunction("../../../dist/netlify/server/server.mjs");
	expect(source).toContain('import { handle } from "../../../dist/netlify/server/server.mjs";');
	expect(source).toContain('path: "/*"');
	expect(source).toContain("preferStatic: true");
});

test("a schedule function runs at its cron time", () => {
	const source = scheduleFunction("./server.mjs", "*/5 * * * *");
	expect(source).toContain('await scheduled("*/5 * * * *");');
	expect(source).toContain('schedule: "*/5 * * * *"');
});

test("assets are cached under the base path", () => {
	const site = new Site();
	expect(assetHeaders(site)).toBe(
		"/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n",
	);
	site.basePath = "/app";
	expect(assetHeaders(site).startsWith("/app/assets/*")).toBe(true);
});

test("a site's own _headers file is kept, after the asset rules", async () => {
	const folder = mkdtempSync(path.join(os.tmpdir(), "torpor-netlify-"));
	try {
		const site = new Site();
		// None: just the rules
		await writeHeaders(site, folder);
		expect(readFileSync(path.join(folder, "_headers"), "utf-8")).toBe(assetHeaders(site));

		// (Copied from src/public with the rest of the client output)
		const own = "/*\n  X-Frame-Options: DENY\n";
		writeFileSync(path.join(folder, "_headers"), own);
		await writeHeaders(site, folder);
		expect(readFileSync(path.join(folder, "_headers"), "utf-8")).toBe(
			`${assetHeaders(site)}\n${own}`,
		);

		// With a base path it's in that subfolder, where Netlify won't read it
		site.basePath = "/app/";
		rmSync(path.join(folder, "_headers"));
		mkdirSync(path.join(folder, "app"));
		writeFileSync(path.join(folder, "app", "_headers"), own);
		await writeHeaders(site, folder);
		expect(readFileSync(path.join(folder, "_headers"), "utf-8")).toBe(
			`${assetHeaders(site)}\n${own}`,
		);
		expect(existsSync(path.join(folder, "app", "_headers"))).toBe(false);
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
});
