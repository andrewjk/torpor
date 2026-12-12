import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import { TextDocument } from "vscode-languageserver-textdocument";
import { afterAll, beforeEach, expect, test } from "vite-plus/test";
import { affectsTypeScriptEnv, loadDocument, resetTypeScriptEnv } from "../src/script/loadDocument";

const tempFolders: string[] = [];

/** A project with a component, and the given files */
function createProject(files: Record<string, unknown>): { folder: string; document: TextDocument } {
	const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "torpor-lsp-config-")));
	tempFolders.push(folder);
	fs.mkdirSync(path.join(folder, "node_modules"));
	for (const [name, content] of Object.entries(files)) {
		fs.writeFileSync(path.join(folder, name), JSON.stringify(content));
	}
	const filename = path.join(folder, "Hello.torp");
	const source = `export default function Hello() {\n\t@render {\n\t\t<p>hello</p>\n\t}\n}\n`;
	fs.writeFileSync(filename, source);
	const document = TextDocument.create(url.pathToFileURL(filename).href, "torpor", 1, source);
	return { folder, document };
}

function loadedConfig(document: TextDocument) {
	const result = loadDocument(document);
	if (!result.ok) throw new Error(JSON.stringify(result.errors));
	return result.vts.config;
}

beforeEach(() => resetTypeScriptEnv());

afterAll(() => {
	resetTypeScriptEnv();
	for (const folder of tempFolders) {
		fs.rmSync(folder, { recursive: true, force: true });
	}
});

test("a change to the tsconfig, or one it extends, rebuilds with the new options", () => {
	const { folder, document } = createProject({
		"base.json": { compilerOptions: { strict: false } },
		"tsconfig.json": { extends: "./base.json" },
	});
	expect(loadedConfig(document).strict).toBe(false);

	// The config files it was built from, and not others
	expect(affectsTypeScriptEnv(path.join(folder, "tsconfig.json"))).toBe(true);
	expect(affectsTypeScriptEnv(path.join(folder, "base.json"))).toBe(true);
	expect(affectsTypeScriptEnv(path.join(folder, "tsconfig.other.json"))).toBe(false);

	fs.writeFileSync(
		path.join(folder, "base.json"),
		JSON.stringify({ compilerOptions: { strict: true } }),
	);
	resetTypeScriptEnv();
	expect(loadedConfig(document).strict).toBe(true);
});

test("a new tsconfig rebuilds an environment that was built without one", () => {
	const { folder, document } = createProject({});
	expect(loadedConfig(document).strict).toBeUndefined();
	expect(affectsTypeScriptEnv(path.join(folder, "tsconfig.json"))).toBe(true);
	expect(affectsTypeScriptEnv(path.join(folder, "package.json"))).toBe(false);

	fs.writeFileSync(
		path.join(folder, "tsconfig.json"),
		JSON.stringify({ compilerOptions: { strict: true } }),
	);
	resetTypeScriptEnv();
	expect(loadedConfig(document).strict).toBe(true);
});

test("nothing needs rebuilding before the environment is built", () => {
	expect(affectsTypeScriptEnv("/somewhere/tsconfig.json")).toBe(false);
});
