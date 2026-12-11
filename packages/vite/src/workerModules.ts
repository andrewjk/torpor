import path from "node:path";
import { parseAst } from "vite";

/**
 * Worker modules: `.worker.ts` (or `.js`, `.mts`, `.mjs`) files whose exports
 * run in a Web Worker when the page imports them. Each export must be an async
 * function, so its type is already what the page gets: a call that returns a
 * promise.
 *
 * The page imports a generated module (`workerClientCode`) that starts the
 * worker on the first call and sends it each call; the worker's entry
 * (`workerHostCode`) imports the real module and runs the calls. On the
 * server, the real module is imported and runs in-process.
 */

/** Whether a file (without its query) is a worker module, by its name. */
export function isWorkerModule(file: string): boolean {
	return WORKER_MODULE_RE.test(file);
}

const WORKER_MODULE_RE = /\.worker\.[cm]?[jt]s$/;

/** The query of the URL that the page starts a worker module's worker with. */
export const WORKER_HOST_QUERY = "torpor-worker";

/** The query that imports a worker module itself, rather than its page side. */
export const WORKER_RAW_QUERY = "torpor-worker-raw";

/**
 * Gets the names of a worker module's exports, checking that each is an async
 * function. Type-only exports are skipped.
 *
 * @throws An error naming the first export that isn't supported
 */
export function workerExportNames(code: string, file: string): string[] {
	const program = parseAst(code, { lang: /\.[cm]?ts$/.test(file) ? "ts" : "js" }, file);
	const names: string[] = [];
	const fail = (message: string): never => {
		throw new Error(`${message} (in the worker module ${path.basename(file)})`);
	};
	for (const statement of program.body as any[]) {
		switch (statement.type) {
			case "ExportDefaultDeclaration":
				fail(
					"A worker module can't have a default export, as its exports are called by name. Export named async functions instead",
				);
				break;
			case "ExportAllDeclaration":
				fail(
					"A worker module can't re-export another module's exports. Export async functions from it directly",
				);
				break;
			case "ExportNamedDeclaration": {
				if (statement.exportKind === "type") break;
				const declaration = statement.declaration;
				if (declaration === null || declaration === undefined) {
					fail(
						"A worker module's exports must be declared where they're exported (`export async function name() { … }`), not exported in a list",
					);
				} else if (declaration.type === "FunctionDeclaration") {
					checkAsync(declaration, declaration.id.name, fail);
					names.push(declaration.id.name);
				} else if (declaration.type === "VariableDeclaration") {
					for (const declarator of declaration.declarations) {
						const name = declarator.id.type === "Identifier" ? declarator.id.name : undefined;
						if (name === undefined) {
							fail("A worker module's exports must be named functions, not destructured values");
						}
						const init = declarator.init;
						if (init?.type !== "ArrowFunctionExpression" && init?.type !== "FunctionExpression") {
							fail(
								`A worker module can only export async functions, and \`${name}\` isn't a function: calls from the page are the only way to reach the worker`,
							);
						}
						checkAsync(init, name!, fail);
						names.push(name!);
					}
				} else if (!declaration.type.startsWith("TS")) {
					// Classes and enums (type aliases and interfaces are fine)
					fail("A worker module can only export async functions");
				}
				break;
			}
		}
	}
	return names;
}

function checkAsync(fn: any, name: string, fail: (message: string) => never): void {
	if (fn.generator) {
		fail(`\`${name}\` is a generator, and worker modules can't export generators yet`);
	}
	if (!fn.async) {
		fail(
			`\`${name}\` must be async: calls from the page return promises, so its type should say so. Make it \`async function ${name}\``,
		);
	}
}

/**
 * The module the page imports in place of a worker module: each export sends
 * its call to the module's worker.
 *
 * @param file The worker module's path
 * @param names Its exports' names
 */
export function workerClientCode(file: string, names: string[]): string {
	const self = `./${path.basename(file)}`;
	const lines = [
		`import { t_worker_client } from "@torpor/view/worker";`,
		`const t_call = t_worker_client(`,
		`\t() => new Worker(new URL(${JSON.stringify(`${self}?${WORKER_HOST_QUERY}`)}, import.meta.url), { type: "module" }),`,
		`\t() => import(${JSON.stringify(`${self}?${WORKER_RAW_QUERY}`)}),`,
		`);`,
	];
	for (const name of names) {
		lines.push(
			`export function ${name}(...args) {`,
			`\treturn t_call(${JSON.stringify(name)}, args);`,
			`}`,
		);
	}
	return lines.join("\n") + "\n";
}

/**
 * The entry of a worker module's worker: it imports the module itself, and
 * runs the page's calls.
 *
 * @param file The worker module's path
 */
export function workerHostCode(file: string): string {
	const self = `./${path.basename(file)}`;
	return [
		`import { t_worker_host } from "@torpor/view/worker";`,
		`import * as t_module from ${JSON.stringify(`${self}?${WORKER_RAW_QUERY}`)};`,
		`t_worker_host(t_module);`,
	].join("\n");
}
