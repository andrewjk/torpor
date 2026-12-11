import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import errorMessages from "../src/compile/errorMessages";

const docsFile = path.resolve(
	import.meta.dirname,
	"../../../site/src/views/docs/CompilerErrorsPage.torp",
);

test("every compiler error code has a docs entry", () => {
	const codes = Object.keys(errorMessages);
	const entries = [...fs.readFileSync(docsFile, "utf8").matchAll(/<h3 id="([a-z_]+)"/g)].map(
		(match) => match[1],
	);
	expect(codes.length).toBeGreaterThan(0);
	expect(entries.sort()).toEqual(codes.sort());
});
