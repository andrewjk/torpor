import type ControlNode from "../types/nodes/ControlNode";
import type ElementNode from "../types/nodes/ElementNode";
import type OperationType from "../types/nodes/OperationType";
import type RootNode from "../types/nodes/RootNode";
import { skipStringOrComment } from "../utils/codeScanner";
import isControlNode from "../utils/isControlNode";
import trimMatched from "../utils/trimMatched";
import trimStart from "../utils/trimStart";
import type ParseStatus from "./ParseStatus";
import addSpaceElement from "./addSpaceElement";
import parseElement from "./parseElement";
import parseInlineScript from "./parseInlineScript";
import accept from "./utils/accept";
import addError from "./utils/addError";
import consumeSpace from "./utils/consumeSpace";
import isSpaceChar from "./utils/isSpaceChar";
import pushChild from "./utils/pushChild";

const controlOperations = [
	"@if",
	"@else",
	"@for",
	"@key",
	"@switch",
	"@case",
	"@default",
	"@await",
	"@with",
	"@try",
	"@catch",
	"@replace",
	"@html",
	"@const",
	"@console",
	"@debugger",
	"@function",
	"@async function",
];

const standaloneOperations = [
	"@key",
	"@html",
	"@const",
	"@console",
	"@debugger",
	"@function",
	"@async function",
];

export default function parseControl(
	status: ParseStatus,
	parentNode: RootNode | ElementNode | ControlNode,
): void {
	const node = parseControlOpen(status);
	if (!node) {
		return;
	}

	// Some operations don't have children
	if (standaloneOperations.includes(node.operation)) {
		wrangleControlNode(node, parentNode, status);
		return;
	}

	// Get the children
	while (status.i < status.source.length) {
		addSpaceElement(node, status);
		if (accept("}", status)) {
			// It's the end of the control block, so we're done here
			break;
		} else if (accept("<", status, false)) {
			// It's a child element
			const child = parseElement(status);
			pushChild(node, child);
		} else if (accept("@//", status)) {
			// Swallow one-line comments
			status.i = status.source.indexOf("\n", status.i) + 1;
		} else if (accept("@/*", status)) {
			// Swallow block comments
			status.i = status.source.indexOf("*/", status.i) + 2;
		} else if (accept("@", status, false)) {
			// It's a nested control
			parseControl(status, node);
		} else if (accept("case", status, false) || accept("key", status, false)) {
			// `case` and `key` can be bare in a control block
			parseControl(status, node);
		} else {
			// Can't have text content in control blocks
			const char = status.source[status.i];
			addError(
				status,
				"unexpected_control_token",
				`Unexpected token in control block: ${char}`,
				status.i,
				// TODO: Should probably go until a boundary
				status.i + 1,
			);
			// Skip the rest of the block, so that the elements around it still
			// close and the error isn't buried under knock-on errors
			skipControlBody(status);
			break;
		}
	}

	wrangleControlNode(node, parentNode, status);

	parseControlBranches(status, parentNode);
}

/**
 * Moves past the closing brace of the control block that the parser is in,
 * counting nested braces. The content is text, not code, so quotes aren't
 * strings (an apostrophe in "don't" mustn't swallow the rest).
 */
function skipControlBody(status: ParseStatus) {
	let depth = 1;
	for (; status.i < status.source.length; status.i++) {
		const char = status.source[status.i];
		if (char === "{") {
			depth++;
		} else if (char === "}" && --depth === 0) {
			status.i++;
			return;
		}
	}
}

function parseControlOpen(status: ParseStatus): ControlNode | null {
	const start = status.i;
	let statementStart = start;

	let operation = "";
	for (status.i; status.i < status.source.length; status.i++) {
		const char = status.source[status.i];
		if (
			(isSpaceChar(status.source, status.i) && operation !== "@async") ||
			(accept(":", status) && operation === "default") ||
			(accept(".", status) && operation === "@console") ||
			(accept("(", status, false) && operation === "@html")
		) {
			break;
		}
		operation += char;
	}

	// Some operations (else etc) don't start with an @
	if (!operation.startsWith("@")) {
		operation = "@" + operation;
	} else {
		statementStart++;
	}

	let statement = "";
	if (controlOperations.includes(operation)) {
		statement = parseControlStatement(start, operation, status);

		// Special processing for functions -- read until the closing brace
		if (operation === "@function" || operation === "@async function") {
			statement += ` {${parseInlineScript(status)}}`;
			accept("}", status);
		}

		// Special processing for replace and html
		if (operation === "@replace" || operation === "@html") {
			statement = trimMatched(statement.substring(statement.indexOf("(")).trim(), "(", ")");
		}

		// The old `@await (promise) { … } then (v) { … } catch (e) { … }`
		// control is removed (ASYNC.md → "Roads not taken"). The current `@await` is
		// the async boundary (formerly `@loading`): statement-less, with an
		// optional `with { … }` branch for the pending state.
		if (operation === "@await" && /^await\s*\(/.test(statement)) {
			addError(
				status,
				"removed_await_syntax",
				"old `@await (expr) { … } then (…) { … }` syntax is removed — use `@await { … } with { … }` with `$async` getters",
				start,
				status.i,
			);
		}
	} else {
		// An unescaped literal `@` in element text (e.g. `<code>@for</code>`)
		// scans as an operation and swallows the markup that follows — which
		// usually also eats the enclosing element's closing tag, producing a
		// confusing "Unclosed non-void element" error further on. When the
		// "operation" is a `@word` glued straight onto a tag, point at the
		// escaping instead.
		if (/^@[a-zA-Z]+</.test(operation)) {
			addError(
				status,
				"unknown_operation",
				`Unknown operation: ${operation}. A literal '@' in text must be escaped as '&#64;'`,
				start,
				status.i,
			);
			return null;
		}
		// TODO: Should probably advance until a closing brace or a newline
		addError(
			status,
			"unknown_operation",
			`Unknown operation: ${operation}`,
			status.i,
			status.i + operation.length,
		);
		return null;
	}

	return {
		type: "control",
		operation: operation as OperationType,
		statement,
		children: [],
		span: { start: statementStart, end: status.i },
	};
}

function parseControlStatement(start: number, operation: string, status: ParseStatus) {
	const standalone = standaloneOperations.includes(operation);
	// Standalone statements (`@const`, `@key`, …) are line-based: a brace in
	// their expression (e.g. `@const obj = { a: 1 }`) is not a control body.
	// Functions are the exception: their brace opens the body parsed below.
	const braceStartsBody =
		!standalone || operation === "@function" || operation === "@async function";

	let parenCount = 0;
	while (status.i < status.source.length) {
		const skipped = skipStringOrComment(status.source, status.i);
		if (skipped !== -1) {
			status.i = skipped;
			continue;
		}
		if (accept("(", status)) {
			parenCount += 1;
		} else if (accept(")", status)) {
			parenCount -= 1;
		} else if ((accept("{", status) && braceStartsBody) || (accept("\n", status) && standalone)) {
			if (parenCount === 0) {
				return trimStart(status.source.substring(start, status.i - 1).trim(), "@");
			}
		} else {
			status.i += 1;
		}
	}
	return trimStart(status.source.substring(start, status.i).trim(), "@");
}

/**
 * Groups the control node into the correct parent e.g. if/else into an if group
 * @param node The control node
 * @param parentNode The parent node
 * @param status The parse status, for error reporting
 */
function wrangleControlNode(
	node: ControlNode,
	parentNode: RootNode | ElementNode | ControlNode,
	status: ParseStatus,
) {
	// Group
	// * if/else into an if group
	// * for into a for group
	// * switch into a switch group (cases will have the correct parent)
	// * await/with into an await group
	// * try/catch into a try group
	// * replace into a replace group
	// * html into a html group
	if (node.operation === "@if") {
		const ifGroup: ControlNode = {
			type: "control",
			operation: "@if group",
			statement: "",
			children: [node],
			span: { start: 0, end: 0 },
		};
		parentNode.children.push(ifGroup);
	} else if (node.operation === "@else") {
		if (/^else\s+if/.test(node.statement)) {
			node.operation = "@else if";
		}
		for (let i = parentNode.children.length - 1; i >= 0; i--) {
			const lastChild = parentNode.children[i];
			// TODO: Break if it's an element, do more checking
			if (isControlNode(lastChild) && lastChild.operation === "@if group") {
				lastChild.children.push(node);
				break;
			}
		}
	}
	// @ts-ignore
	else if (node.operation === "@for") {
		const forGroup: ControlNode = {
			type: "control",
			operation: "@for group",
			statement: "",
			children: [node],
			span: { start: 0, end: 0 },
		};
		parentNode.children.push(forGroup);
	}
	// @ts-ignore
	else if (node.operation === "@switch") {
		node.operation = "@switch group";
		parentNode.children.push(node);
	} else if (node.operation === "@await") {
		const awaitGroup: ControlNode = {
			type: "control",
			operation: "@await group",
			statement: "",
			children: [node],
			span: { start: 0, end: 0 },
		};
		parentNode.children.push(awaitGroup);
	} else if (node.operation === "@with") {
		for (let i = parentNode.children.length - 1; i >= 0; i--) {
			const lastChild = parentNode.children[i];
			// TODO: Break if it's an element, do more checking
			if (isControlNode(lastChild) && lastChild.operation === "@await group") {
				lastChild.children.push(node);
				break;
			}
		}
	} else if (node.operation === "@catch") {
		// `@catch` attaches only to the nearest `@try group` — and only
		// once; a second `@catch` on the same group would be silently
		// dropped by the builders
		let attached = false;
		let duplicate = false;
		for (let i = parentNode.children.length - 1; i >= 0; i--) {
			const lastChild = parentNode.children[i];
			// TODO: Break if it's an element, do more checking
			if (isControlNode(lastChild) && lastChild.operation === "@try group") {
				if (
					lastChild.children.some((child) => isControlNode(child) && child.operation === "@catch")
				) {
					duplicate = true;
				} else {
					lastChild.children.push(node);
					attached = true;
				}
				break;
			}
		}
		if (!attached) {
			addError(
				status,
				duplicate ? "duplicate_catch" : "catch_without_try",
				duplicate
					? "`@try` cannot have more than one `@catch` block"
					: "`@catch` must follow a `@try` block",
				node.span.start,
				node.span.end,
			);
		}
	} else if (node.operation === "@try") {
		const tryGroup: ControlNode = {
			type: "control",
			operation: "@try group",
			statement: "",
			children: [node],
			span: { start: 0, end: 0 },
		};
		parentNode.children.push(tryGroup);
	} else if (node.operation === "@replace") {
		const replaceGroup: ControlNode = {
			type: "control",
			operation: "@replace group",
			statement: "",
			children: [node],
			span: { start: 0, end: 0 },
		};
		parentNode.children.push(replaceGroup);
	} else if (node.operation === "@html") {
		const htmlGroup: ControlNode = {
			type: "control",
			operation: "@html group",
			statement: "",
			children: [node],
			span: { start: 0, end: 0 },
		};
		parentNode.children.push(htmlGroup);
	} else {
		parentNode.children.push(node);
	}
}

/**
 * Parses control branches that don't start with an @ symbol e.g. else or case
 * @param status The parse status
 * @param parentNode The parent node
 */
function parseControlBranches(
	status: ParseStatus,
	parentNode: RootNode | ElementNode | ControlNode,
) {
	// Look ahead and see if we have another control statement
	// NOTE: We could be more strict here (e.g. we could check that an else is
	// after an if), but for now we are just leaving it to the JS parser
	let gotAnotherBranch = true;
	while (gotAnotherBranch) {
		let start = status.i;
		status.i += 1;
		consumeSpace(status);
		if (
			accept("else", status, false) ||
			accept("case", status, false) ||
			accept("default", status, false) ||
			accept("catch", status, false) ||
			accept("with", status, false)
		) {
			parseControl(status, parentNode);
		} else {
			gotAnotherBranch = false;
			status.i = start;
		}
	}
}
