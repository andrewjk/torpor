import { build, parse } from "@torpor/view/compile";
import fs from "node:fs";
import path from "node:path";
import pathReplace from "./pathReplace";
import type Diagnostic from "./types/Diagnostic";
import type SourceMap from "./types/SourceMap";
import type VirtualTypeScript from "./types/VirtualTypeScript";

interface TransformResult {
	ok: boolean;
	errors: Diagnostic[];
	content: string;
	map: SourceMap[];
}

export default function transformDocument(
	vts: VirtualTypeScript,
	filename: string,
	source: string,
	debug = false,
): TransformResult {
	try {
		// Build the main file as a component
		const parsed = parse(source);

		// If not ok, don't validate
		if (!parsed.ok) {
			return {
				ok: false,
				errors: parsed.errors.map((e) => {
					let lineTextStart = e.startIndex;
					while (lineTextStart >= 0) {
						if (source[lineTextStart] === "\n") {
							lineTextStart++;
							break;
						}
						lineTextStart--;
					}
					let lineTextEnd: number | undefined = source.indexOf("\n", e.startIndex);
					if (lineTextEnd === -1) lineTextEnd = undefined;
					return {
						path: filename,
						message: e.message,
						code: e.code,
						range: {
							start: { line: e.startLine, character: e.startChar },
							end: { line: e.endLine, character: e.endChar },
						},
						lineText: source.substring(lineTextStart, lineTextEnd),
					} satisfies Diagnostic;
				}),
				content: "",
				map: [],
			};
		}

		// Build for checking: the code keeps the template's control flow, so
		// narrowing and loop variable types carry into blocks
		let { code, map } = build(parsed.template!, { mapped: true, check: true });

		code = importComponentFiles(vts, filename, code, map, debug);

		//console.log(code);
		//console.log(map);

		return {
			ok: true,
			errors: [],
			content: code,
			map,
		};
	} catch (ex) {
		const message = ex instanceof Error ? ex.stack : String(ex);
		console.log("Failed to compile", filename);
		console.log(message);
		return {
			ok: false,
			errors: [],
			content: "",
			map: [],
		};
	}
}

function importComponentFiles(
	vts: VirtualTypeScript,
	filename: string,
	content: string,
	map: SourceMap[],
	_debug = false,
): string {
	if (!/^\s*import\s+(.+?)\s+from\s+(.+?);*\s*$/ms.test(content)) {
		return content;
	}

	// Build imported component files and add them to the virtual file map
	// TODO: Handle files from node_modules? Might get done automatically by typescript-vfs

	// HACK: We're assuming that all imports are at the top of the file, and
	// that there are not multiple imports on the one line
	const first = map.shift()!;
	const filepath = path.dirname(filename);

	let moved = 0;
	let newMaps: SourceMap[] = [];

	for (let i = 0; i < first.script.length; i++) {
		if (first.script[i] === "/") {
			// Skip comments
			if (first.script[i + 1] === "/") {
				i = first.script.indexOf("\n", i);
			} else if (first.script[i + 1] === "*") {
				i = first.script.indexOf("*/", i);
			}
			if (i === -1) {
				return content;
			}
		} else if (first.script[i] === "i") {
			const match = first.script.substring(i).match(/import\s+(.+?)\s+from\s+(.+?);*\s*$/ms);
			if (match === null) continue;

			const oldImport = match[0];
			//const names = match[1];
			const importedFile = match[2];

			// Strip quotes
			let importFile = importedFile;
			if (
				(importFile.startsWith("'") && importFile.endsWith("'")) ||
				(importFile.startsWith('"') && importFile.endsWith('"'))
			) {
				importFile = importFile.substring(1, importFile.length - 1);
			}

			// Just map import files that aren't components
			if (!importFile.endsWith(".torp")) {
				newMaps.push({
					script: oldImport,
					source: {
						start: i,
						end: i + oldImport.length,
					},
					compiled: {
						start: first.compiled.start + i + moved,
						end: first.compiled.start + i + moved + oldImport.length,
					},
				});
				continue;
			}

			// Get the absolute path of the import file
			let typeFile = importFile.startsWith(".") ? path.join(filepath, importFile) : importFile;

			// Replace aliased paths from tsconfig.json
			if (vts.configPath && vts.config.options.paths) {
				// HACK: Get the longest match etc
				const oldTypeFile = typeFile;
				for (let [srcGlob, paths] of Object.entries(vts.config.options.paths)) {
					for (let destGlob of paths) {
						typeFile = pathReplace(srcGlob, destGlob, typeFile);
					}
				}
				// The import may now be relative to the tsconfig file, so make it absolute
				if (typeFile !== oldTypeFile && typeFile.startsWith(".")) {
					typeFile = path.join(vts.configPath, typeFile);
				}
			}

			// A component a package ships is left for TypeScript to resolve, to
			// the package's `Name.d.torp.ts`
			if (!importFile.startsWith(".") && !path.isAbsolute(typeFile)) {
				newMaps.push({
					script: oldImport,
					source: {
						start: i,
						end: i + oldImport.length,
					},
					compiled: {
						start: first.compiled.start + i + moved,
						end: first.compiled.start + i + moved + oldImport.length,
					},
				});
				continue;
			}

			// Create the virtual file for the component
			const key = typeFile.replace(/\.torp$/, ".ts");
			if (!vts.virtualFiles.has(key) && fs.existsSync(typeFile)) {
				// Mark as in progress before transforming, so that circular
				// component imports don't recurse forever
				vts.virtualFiles.set(key, "");
				const typeSource = fs.readFileSync(typeFile, "utf8");
				const { content, map: importedMap } = transformDocument(vts, typeFile, typeSource);
				vts.virtualFiles.set(key, content);
				// Map it back to its source too, for errors reported in it
				vts.virtualFileMaps.set(key, { sourceFile: typeFile, map: importedMap });
				vts.env.createFile(key, content);
			}

			// Replace the import file with the virtual file
			let oldLength = content.length;
			let newValue = typeFile.replace(".torp", ".ts");
			// HACK: We could concat this if we could be bothered
			let newImport = oldImport.replace(importFile, newValue);
			content = content.replace(oldImport, newImport);

			// Move subsequent ranges around
			let diff = content.length - oldLength;
			for (let mapped of map) {
				mapped.compiled.start += diff;
				mapped.compiled.end += diff;
			}

			// Add a range for the changed import
			newMaps.push({
				script: oldImport,
				source: {
					start: i,
					end: i + oldImport.length,
				},
				compiled: {
					start: first.compiled.start + i + moved,
					end: first.compiled.start + i + moved + newImport.length,
				},
			});

			moved += diff;
			i += oldImport.length;
		}
	}

	map.unshift(...newMaps);

	return content;
}
