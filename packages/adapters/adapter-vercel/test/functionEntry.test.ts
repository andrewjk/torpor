import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, afterEach, expect, test, vi } from "vite-plus/test";
import { functionEntry, SCHEDULE_PATH } from "../src/adapter";

const folder = mkdtempSync(path.join(os.tmpdir(), "torpor-vercel-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
afterEach(() => vi.unstubAllEnvs());

type Entry = {
	handler: (request: Request) => Promise<Response>;
	options: { protocol?: string };
	ran: string[];
};

/** The function's entry, with stand-ins for what the build gives it. */
async function loadEntry(name: string): Promise<Entry> {
	const ran: string[] = [];
	(globalThis as any).__ran = ran;
	const source = functionEntry(["0 3 * * *"])
		.replace(
			/import \{ createFetchHandler \} from .*;/,
			"const createFetchHandler = (handler, options) => ({ handler, options });",
		)
		.replace(
			/import \{ Server, load, runSchedule \} from "torpor:server";/,
			`class Server { add() {} fetch() { return new Response("site"); } }
const load = () => {};
const runSchedule = async (cron) => { globalThis.__ran.push(cron); };`,
		)
		.replace(/import template from "torpor:template";/, "const template = undefined;");
	const file = path.join(folder, `${name}.mjs`);
	writeFileSync(file, source);
	const entry = (await import(/* @vite-ignore */ pathToFileURL(file).href)).default;
	return { ...entry, ran };
}

const schedule = (authorization?: string) =>
	new Request(`https://example.com${SCHEDULE_PATH}0`, {
		headers: authorization === undefined ? {} : { Authorization: authorization },
	});

test("a schedule only runs with the cron secret", async () => {
	vi.stubEnv("CRON_SECRET", "s3cret");
	const entry = await loadEntry("secret");
	expect((await entry.handler(schedule())).status).toBe(401);
	expect((await entry.handler(schedule("Bearer wrong"))).status).toBe(401);
	expect((await entry.handler(schedule("Bearer s3cre"))).status).toBe(401);
	expect((await entry.handler(schedule("s3cret"))).status).toBe(401);
	expect(entry.ran).toEqual([]);
	expect((await entry.handler(schedule("Bearer s3cret"))).status).toBe(204);
	expect(entry.ran).toEqual(["0 3 * * *"]);

	// Other paths are the site's, and there's no schedule 1
	expect(await (await entry.handler(new Request("https://example.com/"))).text()).toBe("site");
	const missing = new Request(`https://example.com${SCHEDULE_PATH}1`);
	expect((await entry.handler(missing)).status).toBe(404);
});

test("without a cron secret, no schedule runs", async () => {
	vi.stubEnv("CRON_SECRET", "");
	const logged = vi.spyOn(console, "error").mockImplementation(() => {});
	const entry = await loadEntry("no-secret");
	expect((await entry.handler(schedule("Bearer "))).status).toBe(500);
	expect((await entry.handler(schedule("Bearer undefined"))).status).toBe(500);
	expect(entry.ran).toEqual([]);
	logged.mockRestore();
});

test("requests' urls are https, as Vercel serves them", async () => {
	expect((await loadEntry("protocol")).options.protocol).toBe("https");
});
