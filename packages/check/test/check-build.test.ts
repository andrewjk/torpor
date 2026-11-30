import path from "node:path";
import { expect, test } from "vite-plus/test";
import checkFile from "../src/checkFile";
import findFiles from "../src/findFiles";

const buildFolder = path.join(__dirname, "check-build");
const filesFolder = path.join(__dirname, "files");

function errorsIn(file: string) {
	return checkFile(path.join(buildFolder, file)).filter(
		(e) =>
			e.message !== "Cannot find module '@torpor/view' or its corresponding type declarations.",
	);
}

test("narrowing reaches into blocks, slots and loops, and loop variables keep their types", () => {
	expect(errorsIn("Narrowing.torp").map((e) => e.message)).toEqual([]);
});

test("an error on a loop variable is reported where it is", () => {
	const errors = errorsIn("LoopError.torp");
	expect(errors.map((e) => e.message)).toEqual([
		"Property 'missing' does not exist on type 'Note'.",
	]);
	expect(errors[0].range.start.line).toBe(9);
	expect(errors[0].lineText?.trim()).toBe("<li>{note.missing}</li>");
});

test("a file in the include list is found, not treated as a folder", () => {
	const files = findFiles(filesFolder, ["src/**/*", "site.config.ts"], [], false);
	expect(files.sort()).toEqual(["site.config.ts", "src/Page.torp"]);
});

test("JavaScript files are only found when the project allows them", () => {
	expect(findFiles(filesFolder, ["src"], [], false)).toEqual(["src/Page.torp"]);
	expect(findFiles(filesFolder, ["src"], [], true).sort()).toEqual([
		"src/Page.torp",
		"src/public/bundle.js",
	]);
});
