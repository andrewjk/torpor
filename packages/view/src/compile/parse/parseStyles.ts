import type AttributeNode from "../types/styles/AttributeNode";
import type BlockNode from "../types/styles/BlockNode";
import CommentNode from "../types/styles/CommentNode";
import type StyleNode from "../types/styles/StyleNode";
import hash from "../utils/hash";
import type ParseStatus from "./ParseStatus";
import accept from "./utils/accept";
import consumeSpace from "./utils/consumeSpace";
import consumeUntil from "./utils/consumeUntil";
import expect from "./utils/expect";
import isSpaceChar from "./utils/isSpaceChar";

export default function parseStyles(source: string, status: ParseStatus): void {
	const current = status.components.at(-1);
	if (!current) return;

	current.style = {
		global: false,
		children: [],
		hash: hash(source),
	};

	const styleStatus: ParseStatus = {
		source,
		i: 0,
		marker: 0,
		level: 0,
		braces: [],
		script: [],
		components: [],
		stack: [],
		errors: [],
	};

	while (styleStatus.i < styleStatus.source.length) {
		if (isSpaceChar(styleStatus.source, styleStatus.i)) {
			consumeSpace(styleStatus);
		} else {
			const node = parseStyleNode(styleStatus);
			if (node) {
				current.style.children.push(node);
			} else {
				break;
			}
		}
	}

	status.errors = status.errors.concat(styleStatus.errors);
}

function parseStyleNode(status: ParseStatus): StyleNode | undefined {
	const gapBefore = /\n\s*\n\s*$/.test(status.source.slice(0, status.i));

	if (accept("//", status, false) || accept("/*", status, false)) {
		return parseComment(status, gapBefore);
	}

	const selectorEnd = scanTo(status.source, status.i, "{");
	const selector = status.source.substring(status.i, selectorEnd).trim();
	status.i = selectorEnd;
	if (expect("{", status)) {
		const block: BlockNode = {
			type: "block",
			selector,
			children: [],
			gapBefore,
		};
		consumeSpace(status);
		while (status.source[status.i] !== "}") {
			if (accept("//", status, false) || accept("/*", status, false)) {
				// Comments are parsed but not emitted
				block.children.push(parseComment(status, false));
			} else if (status.i >= status.source.length) {
				// An unclosed block
				return block;
			} else if (startsNestedRule(status.source, status.i)) {
				const child = parseStyleNode(status);
				if (child) {
					block.children.push(child);
				} else {
					break;
				}
			} else {
				const attribute = parseStyleAttribute(status);
				block.children.push(attribute);
			}
			consumeSpace(status);
		}
		accept("}", status);

		return block;
	}
}

/**
 * Whether the content at `start` in a block is a nested rule (an at-rule, or
 * a rule whose selector may start with a colon, like `:global(…)` or
 * `:hover`) rather than a declaration: a `{` comes before the `;` or `}`
 * that would end a declaration.
 */
function startsNestedRule(source: string, start: number): boolean {
	return source[scanTo(source, start, "{;}")] === "{";
}

/**
 * Returns the index of the first of the `stops` characters from `start`, or
 * the end of the source. Quotes, parentheses and brackets are skipped, as
 * selectors (`[data-x="a;b"]`) and values (`url("a;b")`) can hold any of them.
 */
function scanTo(source: string, start: number, stops: string): number {
	let quote = "";
	let depth = 0;
	for (let i = start; i < source.length; i++) {
		const char = source[i];
		if (quote) {
			if (char === "\\") i++;
			else if (char === quote) quote = "";
		} else if (char === '"' || char === "'") {
			quote = char;
		} else if (char === "(" || char === "[") {
			depth++;
		} else if (char === ")" || char === "]") {
			depth--;
		} else if (depth <= 0 && stops.includes(char)) {
			return i;
		}
	}
	return source.length;
}

function parseComment(status: ParseStatus, gapBefore: boolean): CommentNode {
	const start = status.i;
	if (accept("//", status)) {
		const end = status.source.indexOf("\n", status.i);
		status.i = end === -1 ? status.source.length : end;
	} else {
		accept("/*", status);
		const end = status.source.indexOf("*/", status.i);
		status.i = end === -1 ? status.source.length : end + 2;
	}
	const comment: CommentNode = {
		type: "comment",
		content: status.source.substring(start, status.i),
		gapBefore,
	};
	return comment;
}

function parseStyleAttribute(status: ParseStatus): AttributeNode {
	const gapBefore = /\n\s*\n\s*$/.test(status.source.slice(0, status.i));
	const name = consumeUntil(":", status).trim();
	accept(":", status);
	// A block's last declaration may end at its `}`, without a `;`
	const valueEnd = scanTo(status.source, status.i, ";}");
	const value = status.source.substring(status.i, valueEnd).trim();
	status.i = valueEnd;
	accept(";", status);
	return {
		type: "attribute",
		name,
		value,
		gapBefore,
	};
}
