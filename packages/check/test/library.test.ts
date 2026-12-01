import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "vite-plus/test";
import checkFile from "../src/checkFile";
import emitLibrary from "../src/emitLibrary";

test("components are copied with .js imports and get declarations", () => {
	const src = path.join(__dirname, "library", "src");
	const out = fs.mkdtempSync(path.join(os.tmpdir(), "torp-library-"));
	const errors = emitLibrary(src, out).filter(
		(e) =>
			e.message !== "Cannot find module '@torpor/view' or its corresponding type declarations.",
	);
	expect(errors).toEqual([]);

	const button = fs.readFileSync(path.join(out, "Button.torp"), "utf8");
	expect(button).toContain(`import Icon from "./icons/Icon.torp";`);
	expect(button).toContain(`import type { Tone } from "./types.js";`);

	const dts = fs.readFileSync(path.join(out, "Button.d.torp.ts"), "utf8");
	expect(dts).toContain(`from "./types.js"`);
	expect(dts).toContain("tone: Tone");
	expect(dts).not.toContain(src);
	expect(dts).not.toContain("sourceMappingURL");

	expect(fs.existsSync(path.join(out, "icons", "Icon.torp"))).toBe(true);
	expect(fs.existsSync(path.join(out, "icons", "Icon.d.torp.ts"))).toBe(true);
});

test("a consumer's props are checked against a package's declarations", () => {
	const project = fs.mkdtempSync(path.join(os.tmpdir(), "torp-consumer-"));
	const pkg = path.join(project, "node_modules", "torp-lib");
	fs.mkdirSync(pkg, { recursive: true });
	fs.writeFileSync(
		path.join(pkg, "package.json"),
		JSON.stringify({ name: "torp-lib", type: "module", exports: { "./*": "./*" } }),
	);
	fs.writeFileSync(path.join(pkg, "types.d.ts"), `export type Tone = "quiet" | "loud";\n`);
	// The consumer's own @torpor/view, so that its props objects are typed
	fs.mkdirSync(path.join(project, "node_modules", "@torpor"));
	fs.symlinkSync(
		path.join(__dirname, "..", "..", "view"),
		path.join(project, "node_modules", "@torpor", "view"),
	);
	emitLibrary(path.join(__dirname, "library", "src"), pkg);

	const page = path.join(project, "Page.torp");
	fs.writeFileSync(
		page,
		`import Button from "torp-lib/Button.torp";

export default function Page() {
	@render {
		<Button tone="loud" />
		<Button tone="shouty" />
	}
}
`,
	);
	const errors = checkFile(page);
	expect(errors).toHaveLength(1);
	expect(errors[0].message).toMatch(/Type '"shouty"' is not assignable to type 'Tone'/);
	expect(errors[0].lineText?.trim()).toBe(`<Button tone="shouty" />`);
});
