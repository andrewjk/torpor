import fs from "node:fs";
import path from "node:path";
import { loadDocument } from "./loadDocument";
import type Diagnostic from "./types/Diagnostic";

/**
 * Prepares a folder of `.torp` components to ship in a package, after the
 * package's bundler has built its `.ts` modules into `outDir`. Consumers
 * compile the components themselves, so each `.torp` file is copied as it is,
 * except that its relative `.ts` imports become `.js` to match the built
 * modules. Beside each one goes a `Name.d.torp.ts` declaration, which
 * TypeScript uses for imports of `./Name.torp` (with `allowArbitraryExtensions`),
 * so a consumer's `torp-check` checks the props they pass.
 *
 * @param srcDir The folder of source components
 * @param outDir The folder the package ships, mirroring `srcDir`
 * @returns Errors from compiling the components
 */
export default function emitLibrary(srcDir: string, outDir: string): Diagnostic[] {
	srcDir = path.resolve(srcDir);
	outDir = path.resolve(outDir);

	const errors: Diagnostic[] = [];
	const files = fs
		.readdirSync(srcDir, { recursive: true, encoding: "utf8" })
		.filter((file) => file.endsWith(".torp"));
	for (const file of files) {
		const source = path.join(srcDir, file);
		const target = path.join(outDir, file);
		fs.mkdirSync(path.dirname(target), { recursive: true });
		fs.writeFileSync(target, rewriteImports(fs.readFileSync(source, "utf8"), source));

		const loaded = loadDocument(source);
		if (!loaded.ok) {
			errors.push(...loaded.errors);
			continue;
		}
		const output = loaded.vts.lang.getEmitOutput(loaded.key, true, true);
		const dts = output.outputFiles.find((f) => f.name.endsWith(".d.ts"));
		if (dts === undefined) {
			errors.push({
				path: source,
				message: "No declarations could be emitted for this component",
				range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
			});
			continue;
		}
		// No map is written, so drop the comment pointing at one
		const declarations = dts.text.replace(/\n?\/\/# sourceMappingURL=.*$/, "\n");
		fs.writeFileSync(target.replace(/\.torp$/, ".d.torp.ts"), rewriteImports(declarations, source));
	}
	return errors;
}

/**
 * Rewrites a file's module specifiers for the package: relative `.ts` imports
 * become `.js`, and the absolute paths of the compiled components that
 * `torp-check` substitutes for `.torp` imports go back to relative `.torp`
 * paths.
 */
function rewriteImports(text: string, sourceFile: string): string {
	const folder = path.dirname(sourceFile);
	return text.replace(
		/(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)(["'])([^"']+)\2/g,
		(match, before: string, quote: string, specifier: string) => {
			let result = specifier;
			if (path.isAbsolute(specifier) && specifier.endsWith(".ts")) {
				const component = specifier.replace(/\.ts$/, ".torp");
				if (fs.existsSync(component)) {
					result = path.relative(folder, component).replaceAll(path.sep, "/");
					if (!result.startsWith(".")) result = "./" + result;
				}
			} else if (
				specifier.startsWith(".") &&
				specifier.endsWith(".ts") &&
				!specifier.endsWith(".d.ts")
			) {
				result = specifier.replace(/\.ts$/, ".js");
			}
			return result === specifier ? match : `${before}${quote}${result}${quote}`;
		},
	);
}
