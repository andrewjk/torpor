import type ControlNode from "../../types/nodes/ControlNode";
import Builder from "../../utils/Builder";
import { skipStringOrComment } from "../../utils/codeScanner";
import { declarationNames, findTopLevel, splitTopLevel } from "../../utils/forLoopVarNames";
import type BuildStatus from "./BuildStatus";
import addMappedText from "./addMappedText";
import { injectIntoFunctionBody } from "./forVars";

export default function buildScriptNode(node: ControlNode, status: BuildStatus, b: Builder): void {
	b.append(`/* ${node.operation} */`);
	let text = maybeAppend(node.statement, ";");
	if (node.operation === "@const" && status.options.check !== true && !isLiteralConst(text)) {
		buildConstNode(node, text, status, b);
		return;
	}
	if (node.operation === "@function" || node.operation === "@async function") {
		text = injectIntoFunctionBody(text, status);
	}
	addMappedText("", text, "", node.span, status, b);
}

/**
 * Builds a reactive `@const`. It's declared where it is, as written (for code
 * evaluated directly in the block, like a child component's initial props),
 * and its names become shadow bindings, like loop variables: every effect,
 * handler and callback that reads one re-runs the declaration, so it tracks
 * what the `@const` reads and always sees its latest value.
 *
 * ```
 * @const [, section, id] = $props.path.split("/")
 * <p>{section}</p>
 * ```
 * becomes
 * ```
 * const [, section, id] = $props.path.split("/");
 * $run(() => {
 * 	const [, section, id] = $props.path.split("/");
 * 	t_text_1.textContent = t_fmt(section);
 * });
 * ```
 */
function buildConstNode(node: ControlNode, text: string, status: BuildStatus, b: Builder): void {
	addMappedText("", text, "", node.span, status, b);
	const declares = declarationNames(text);
	status.forVars = [
		...status.forVars,
		...declares.map((name) => ({
			name,
			path: "",
			shadow: true,
			constant: true,
			declaration: text,
			declares,
		})),
	];
}

/**
 * Whether an `@const`'s values read no names at all (`@const suffix = "!"`,
 * `@const x = 2 + 3`), so they can never change and it can stay a plain
 * `const` with no need for its readers to re-run it.
 */
function isLiteralConst(text: string): boolean {
	const source = text.trim().replace(/;$/, "");
	for (const declarator of splitTopLevel(source.replace(/^const\s+/, ""), ",")) {
		const eq = findTopLevel(declarator, (char) => char === "=");
		if (eq === -1) return false;
		const value = maskStrings(declarator.slice(eq + 1));
		// Object keys (`{ a: 1 }`) are names but not reads
		const names = value.replace(/[A-Za-z_$][\w$]*\s*:/g, "").match(/[A-Za-z_$][\w$]*/g) ?? [];
		if (names.some((name) => !LITERAL_NAMES.has(name))) return false;
		// A template literal can interpolate reads
		if (value.includes("${")) return false;
	}
	return true;
}

const LITERAL_NAMES = new Set(["true", "false", "null", "undefined", "NaN", "Infinity"]);

/**
 * Replaces string contents with spaces, so names inside them aren't counted
 * as reads. Template literals are kept whole: their `${...}` can read names.
 */
function maskStrings(source: string): string {
	let masked = "";
	for (let i = 0; i < source.length; i++) {
		const end = skipStringOrComment(source, i);
		if (end === -1) {
			masked += source[i];
			continue;
		}
		masked += source[i] === "`" ? source.substring(i, end) : " ".repeat(end - i);
		i = end - 1;
	}
	return masked;
}

function maybeAppend(text: string, end: string) {
	if (!text.endsWith(end)) {
		text += end;
	}
	return text;
}
