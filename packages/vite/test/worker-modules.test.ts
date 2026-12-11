import { expect, test } from "vite-plus/test";
import torpor from "../src/index";
import { workerClientCode, workerExportNames, workerHostCode } from "../src/workerModules";

const file = "/app/src/stats.worker.ts";

test("worker module -- finds async function exports", () => {
	const code = `
import { helper } from "./helper";
export interface Summary { total: number }
export type Rows = number[];
export async function summarize(rows: Rows): Promise<Summary> { return { total: helper(rows) }; }
export const spin = async (ms: number) => ms;
export const parse = async function (text: string) { return text; };
const local = 1;
`;
	expect(workerExportNames(code, file)).toEqual(["summarize", "spin", "parse"]);
});

test.each([
	["export function sum() { return 1; }", "`sum` must be async"],
	["export const sum = () => 1;", "`sum` must be async"],
	["export const value = 1;", "`value` isn't a function"],
	["export async function* rows() {}", "`rows` is a generator"],
	["export default async function () {}", "can't have a default export"],
	["export * from './other';", "can't re-export"],
	["async function sum() {}\nexport { sum };", "declared where they're exported"],
	["export class Thing {}", "can only export async functions"],
])("worker module -- rejects %s", (code, message) => {
	expect(() => workerExportNames(code, file)).toThrow(message);
});

test("worker module -- the page's code calls the worker", () => {
	const code = workerClientCode(file, ["summarize", "spin"]);
	expect(code).toContain(`new Worker(new URL("./stats.worker.ts?torpor-worker", import.meta.url)`);
	expect(code).toContain(`import("./stats.worker.ts?torpor-worker-raw")`);
	expect(code).toContain(`export function summarize(...args) {`);
	expect(code).toContain(`return t_call("spin", args);`);
});

test("worker module -- the worker's entry runs the module itself", () => {
	const code = workerHostCode(file);
	expect(code).toContain(`import * as t_module from "./stats.worker.ts?torpor-worker-raw";`);
	expect(code).toContain(`t_worker_host(t_module);`);
});

type Transform = (
	code: string,
	id: string,
	options?: { ssr?: boolean },
) => { code: string } | undefined;

function plugins() {
	const page = torpor();
	const config: { worker?: { plugins?: () => unknown[] } } = {};
	(page.config as (config: unknown) => void)(config);
	const worker = config.worker!.plugins!()[0] as typeof page;
	return {
		page: page.transform as unknown as Transform,
		worker: worker.transform as unknown as Transform,
	};
}

const source = "export async function sum(rows: number[]) { return rows.length; }";

test("worker module -- each import gets the right code", () => {
	const { page, worker } = plugins();
	// The page gets the calling code, and the server the module itself
	expect(page(source, file)?.code).toContain("t_worker_client");
	expect(page(source, file, { ssr: true })).toBeUndefined();
	// The worker's entry, in dev (with its query) and in a build (without)
	expect(page(source, `${file}?torpor-worker&worker_file&type=module`)?.code).toContain(
		"t_worker_host",
	);
	expect(worker(source, file)?.code).toContain("t_worker_host");
	// The module itself, and other queries
	expect(page(source, `${file}?torpor-worker-raw`)).toBeUndefined();
	expect(worker(source, `${file}?torpor-worker-raw`)).toBeUndefined();
	expect(page(source, `${file}?raw`)).toBeUndefined();
});

test("worker module -- a worker the app starts itself is left alone", () => {
	const { worker } = plugins();
	// Not imported by the page, so it isn't a worker module's entry
	expect(worker("self.onmessage = () => {};", "/app/src/manual.worker.ts")).toBeUndefined();
});

test("worker module -- the app's own worker plugins are kept", () => {
	const own = { name: "own" };
	const config = { worker: { plugins: () => [own] } };
	(torpor().config as (config: unknown) => void)(config);
	const names = (config.worker.plugins() as { name: string }[]).map((plugin) => plugin.name);
	expect(names).toEqual(["own", "torpor"]);
});
