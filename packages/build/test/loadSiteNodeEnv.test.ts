import { afterEach, expect, test } from "vite-plus/test";
import { createConfigVite } from "../src/run/loadSite";

const original = process.env.NODE_ENV;

afterEach(() => {
	if (original === undefined) {
		delete process.env.NODE_ENV;
	} else {
		process.env.NODE_ENV = original;
	}
});

test("loading the site config leaves an unset NODE_ENV unset", async () => {
	// Otherwise a `tb --build` in the same process would build for development
	delete process.env.NODE_ENV;

	const vite = await createConfigVite();
	await vite.close();

	expect(process.env.NODE_ENV).toBeUndefined();
});

test("loading the site config keeps the user's NODE_ENV", async () => {
	process.env.NODE_ENV = "production";

	const vite = await createConfigVite();
	await vite.close();

	expect(process.env.NODE_ENV).toBe("production");
});
