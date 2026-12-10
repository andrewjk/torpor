import { Site } from "@torpor/build";
import { expect, test } from "vite-plus/test";
import { SCHEDULE_PATH, vercelConfig } from "../src/adapter";

test("files are served first, then the function", () => {
	const config = vercelConfig(new Site(), [], []) as any;
	expect(config.version).toBe(3);
	expect(config.routes.map((r: any) => r.handle ?? r.dest ?? "headers")).toEqual([
		"headers",
		"filesystem",
		"/index",
	]);
	expect(config.crons).toBeUndefined();
});

test("prerendered pages are served at their paths", () => {
	const config = vercelConfig(new Site(), ["index.html", "about/index.html", "a/b/index.html"], []);
	expect((config as any).overrides).toEqual({
		"about/index.html": { path: "about" },
		"a/b/index.html": { path: "a/b" },
	});
});

test("assets are cached under the base path", () => {
	const site = new Site();
	site.basePath = "/app/";
	const config = vercelConfig(site, [], []) as any;
	expect(config.routes[0].src).toBe("^/app/assets/(.*)$");
	expect(config.routes[0].headers["Cache-Control"]).toContain("immutable");
});

test("each schedule gets a path", () => {
	const config = vercelConfig(new Site(), [], ["0 * * * *", "*/5 * * * *"]) as any;
	expect(config.crons).toEqual([
		{ path: `${SCHEDULE_PATH}0`, schedule: "0 * * * *" },
		{ path: `${SCHEDULE_PATH}1`, schedule: "*/5 * * * *" },
	]);
});
