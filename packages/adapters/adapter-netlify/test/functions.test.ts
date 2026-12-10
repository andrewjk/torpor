import { Site } from "@torpor/build";
import { expect, test } from "vite-plus/test";
import { assetHeaders, scheduleFunction, serverFunction } from "../src/adapter";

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
