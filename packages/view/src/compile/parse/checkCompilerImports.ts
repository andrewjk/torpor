import { codeRanges } from "../utils/codeScanner";
import { isInCode } from "../utils/getContextUsage";
import type ParseStatus from "./ParseStatus";
import addError from "./utils/addError";

// Names the compiler imports into compiled components itself (see the
// `importsMap`s in buildCode.ts and buildServerCode.ts), so a user import of
// the same name declares it twice. Values are imported wherever they're used;
// types are imported for the compiled code's own signatures
const COMPILER_VALUES = new Set([
	"$async",
	"$batch",
	"$bind",
	"$cache",
	"$id",
	"$onmount",
	"$peek",
	"$pending",
	"$raw",
	"$refresh",
	"$rest",
	"$run",
	"$stream",
	"$unwrap",
	"$watch",
	"devContext",
	"fromElement",
	"fromServer",
	"fromWebSocket",
]);
const COMPILER_TYPES = new Set(["ListItem", "ListItemSpec", "ServerSlotRender", "SlotRender"]);

/**
 * Reports a top-level import that binds a name the compiler imports itself,
 * at the user's specifier, with what to change. Otherwise the duplicate
 * only shows up as an error in the compiled code.
 */
export default function checkCompilerImports(status: ParseStatus): void {
	const source = status.source;
	const ranges = codeRanges(source);
	const importRegex = /(^|\n)[ \t]*import\s+(?:type\s+)?([^;"'`]*?)\s*from\s*["']/g;
	for (const match of source.matchAll(importRegex)) {
		const clauseStart =
			match.index! + match[1].length + match[0].slice(match[1].length).indexOf(match[2]);
		if (!isInCode(ranges, clauseStart)) continue;
		for (const { name, start } of importedNames(match[2], clauseStart)) {
			if (COMPILER_VALUES.has(name)) {
				addError(
					status,
					"duplicate_compiler_import",
					`Torpor imports \`${name}\` into compiled components wherever it's used, so importing it here declares it twice. Remove it from this import.`,
					start,
					start + name.length,
				);
			} else if (COMPILER_TYPES.has(name)) {
				addError(
					status,
					"duplicate_compiler_import",
					`Torpor's compiled code imports \`${name}\` itself, so importing it here declares it twice. Import it under another name, like \`type ${name} as My${name}\`.`,
					start,
					start + name.length,
				);
			}
		}
	}
}

/** The local names an import clause binds, with their positions. */
function importedNames(clause: string, offset: number): { name: string; start: number }[] {
	const names: { name: string; start: number }[] = [];
	const braceStart = clause.indexOf("{");
	const head = braceStart === -1 ? clause : clause.substring(0, braceStart);

	// `import X from`, `import X, { … } from` and `import * as X from`
	for (const match of head.matchAll(/(?:\*\s*as\s+)?([\w$]+)/g)) {
		if (match[1] === "type") continue;
		names.push({
			name: match[1],
			start: offset + match.index! + match[0].length - match[1].length,
		});
	}

	// `{ a, type b, c as d }`
	if (braceStart !== -1) {
		const braceEnd = clause.indexOf("}", braceStart);
		const inner = clause.substring(braceStart + 1, braceEnd === -1 ? clause.length : braceEnd);
		const innerOffset = offset + braceStart + 1;
		for (const match of inner.matchAll(/(?:type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?/g)) {
			const local = match[2] ?? match[1];
			names.push({
				name: local,
				start: innerOffset + match.index! + match[0].length - local.length,
			});
		}
	}
	return names;
}
