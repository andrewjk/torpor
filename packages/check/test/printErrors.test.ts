import { stripVTControlCharacters } from "node:util";
import ts from "typescript";
import { afterEach, expect, test, vi } from "vite-plus/test";
import printErrors from "../src/printErrors";
import processErrors from "../src/processErrors";
import type Diagnostic from "../src/types/Diagnostic";
import type VirtualTypeScript from "../src/types/VirtualTypeScript";

afterEach(() => {
	vi.restoreAllMocks();
});

/** What printErrors writes, without colours. */
function printed(errors: Diagnostic[]): string {
	const lines: string[] = [];
	vi.spyOn(console, "log").mockImplementation((line = "") => void lines.push(String(line)));
	printErrors("/site", errors);
	return stripVTControlCharacters(lines.join("\n"));
}

test("an error in a script's first column has the whole line", () => {
	const text = 'import { ok } from "x";\n\nnotDefined();\n';
	const file = ts.createSourceFile(
		"/site/src/routes/+page.server.ts",
		text,
		ts.ScriptTarget.ES2022,
	);
	const vts = { virtualFileMaps: new Map() } as unknown as VirtualTypeScript;
	const [error] = processErrors(vts, [
		{
			file,
			start: text.indexOf("notDefined"),
			length: "notDefined".length,
			messageText: "Cannot find name 'notDefined'.",
			category: ts.DiagnosticCategory.Error,
			code: 2304,
		},
	]);
	expect(error.range).toEqual({
		start: { line: 2, character: 0 },
		end: { line: 2, character: 10 },
	});
	expect(error.lineText).toBe("notDefined();");
	expect(error.code).toBe(2304);
});

test("errors are printed with lines and columns counting from 1", () => {
	const output = printed([
		{
			path: "/site/src/a.ts",
			message: "Bad",
			code: 2322,
			range: { start: { line: 2, character: 6 }, end: { line: 2, character: 7 } },
			lineText: "const x = 1;",
		},
	]);
	expect(output).toContain("src/a.ts:3:7 - error TS2322: Bad");
	expect(output).toContain("3 const x = 1;");
	expect(output).toContain("        ~\n");
});

test("a range outside its line is printed within it", () => {
	const output = printed([
		{
			path: "/site/src/a.ts",
			message: "Odd",
			range: { start: { line: 0, character: -1 }, end: { line: 0, character: 99 } },
			lineText: "abc",
		},
	]);
	expect(output).toContain("src/a.ts:1:1 - error: Odd");
	expect(output).toContain("  ~~~");
});

test("a compiler error shows its code, and a link to its docs entry", () => {
	const output = printed([
		{
			path: "/site/src/Demo.torp",
			message: "Unclosed non-void element: p",
			code: "unclosed_element",
			range: { start: { line: 2, character: 2 }, end: { line: 2, character: 4 } },
			lineText: "\t\t<p>Hello",
		},
	]);
	expect(output).toContain(
		"src/Demo.torp:3:3 - error unclosed_element: Unclosed non-void element: p",
	);
	expect(output).toContain("See https://torpor.dev/docs/compiler-errors#unclosed_element");
});

test("a TypeScript error shows its number", () => {
	const output = printed([
		{
			path: "/site/src/Demo.torp",
			message: "Cannot find name 'x'.",
			code: 2304,
			range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } },
		},
	]);
	expect(output).toContain("error TS2304: Cannot find name 'x'.");
	expect(output).not.toContain("See ");
});
