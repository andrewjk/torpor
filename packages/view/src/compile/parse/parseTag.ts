import type Attribute from "../types/nodes/Attribute";
import type ElementNode from "../types/nodes/ElementNode";
import { skipStringOrComment } from "../utils/codeScanner";
import isFullyReactive from "../utils/isFullyReactive";
import type ParseStatus from "./ParseStatus";
import parseInlineScript from "./parseInlineScript";
import addError from "./utils/addError";
import accept from "./utils/accept";
import consumeSpace from "./utils/consumeSpace";
import consumeTagName from "./utils/consumeTagName";
import consumeUntil from "./utils/consumeUntil";

export default function parseTag(status: ParseStatus): ElementNode {
	accept("<", status);

	let closeTag = accept("/", status);

	consumeSpace(status);

	let tagStart = status.i + 1;
	let snailed = accept("@", status);
	let tagName = consumeTagName(status);
	let tagEnd = status.i;

	if (snailed) {
		tagName = "@" + tagName;
	}
	if (closeTag) {
		tagName = "/" + tagName;
	}

	consumeSpace(status);

	let attributes = parseTagAttributes(status);

	let selfClosed = false;
	if (accept("/>", status)) {
		selfClosed = true;
		// Actually, it is kind of convenient to self-close things, and more consistent with
		// component tags...
		//if (!voidTags.includes(tagName)) {
		//	addError(status, `Self-closed non-void element: ${tagName}`, start);
		//}
	} else {
		accept(">", status);
	}

	if (closeTag) {
		selfClosed = true;
	}

	let special = ["slot", "fill", "filldef", "@component", "@element", "@portal"].includes(tagName);

	return {
		type: special ? "special" : "element",
		tagName,
		selfClosed: selfClosed || undefined,
		closed: selfClosed || undefined,
		attributes,
		children: [],
		span: { start: tagStart, end: tagEnd },
	} satisfies ElementNode;
}

function parseTagAttributes(status: ParseStatus): Attribute[] {
	let attributes: Attribute[] = [];
	while (status.i < status.source.length) {
		consumeSpace(status);
		if (accept("@//", status)) {
			// Swallow one-line comments
			status.i = status.source.indexOf("\n", status.i) + 1;
		} else if (accept("@/*", status)) {
			// Swallow block comments
			status.i = status.source.indexOf("*/", status.i) + 2;
		} else if (accept("/>", status, false) || accept(">", status, false)) {
			// That's the end of the attributes
			break;
		} else if (
			accept("<", status, false) ||
			accept("@", status, false) ||
			accept("}", status, false)
		) {
			// It's an unclosed tag -- just bail out here
			break;
		} else {
			const attribute = parseAttribute(status);
			attributes.push(attribute);
		}
	}
	return attributes;
}

/**
 * A shortcut attribute's value: a name or a property read, which gives the
 * attribute its name (`{width}`, `{$state.width}`, `{$props?.width!}`)
 */
const shortcutRegex = /^[A-Za-z_$][\w$]*!?(?:\s*\??\.\s*[A-Za-z_$][\w$]*!?)*$/;

function parseAttribute(status: ParseStatus): Attribute {
	let valueStart = status.i;
	let valueEnd = status.i;
	// A binding shortcut (`&{$state.value}`) binds the property named by the
	// expression's last part, like `&value={$state.value}`
	let bindShortcut = accept("&{", status, false);
	if (bindShortcut) {
		accept("&", status);
		valueStart = valueEnd = status.i;
	}
	// A spread or shortcut (`{...attrs}`, `{width}`) is read as a whole
	// expression, which may have spaces in it, like `{...attrs(a, b)}`
	let name = accept("{", status)
		? `{${parseInlineScript(status)}}`
		: consumeUntil("= \t\r\n/>", status);
	let value: string | undefined = undefined;
	let reactive = false;
	let fullyReactive = false;
	consumeSpace(status);
	if (accept("=", status)) {
		consumeSpace(status);
		valueStart = status.i;
		if (status.source[valueStart] === "`") {
			// A backtick value is a JavaScript template literal expression
			value = parseTemplateLiteral(status);
			valueEnd = status.i;
			reactive = fullyReactive = true;
		} else {
			// Quoted and unquoted values are static strings: braces are
			// literal. Only a whole `{expression}` value is reactive.
			value = parseAttributeValue(status);
			valueEnd = status.i;
			fullyReactive = isFullyReactive(value);
			reactive = fullyReactive;
			if (fullyReactive) {
				value = value.substring(1, value.length - 1);
				valueStart++;
				valueEnd--;
			}
		}
	} else if (name.startsWith("{") && name.endsWith("}")) {
		value = name.substring(1, name.length - 1);
		valueStart++;
		valueEnd = valueStart + name.length;
		if (value.startsWith("...")) {
			// It's a spread attribute, just set the name to the value
			name = value;
		} else {
			// It's a shortcut attribute. It could be e.g. {width} or it could be
			// {$state.width}, but in either case we set the value of the width
			// property
			value = value.trim();
			if (!shortcutRegex.test(value)) {
				// Anything else (`{getType()}`, `{a + b}`) has no name to use,
				// and would otherwise become an attribute named after the code
				addError(
					status,
					"invalid_shorthand_attribute",
					`A shorthand attribute must be a name or a property read (e.g. \`{width}\` or \`{$state.width}\`), not \`${value}\`. Use \`name={...}\` for other values`,
					valueStart,
					valueEnd,
				);
			}
			name = value.split(".").at(-1)!.trim();
		}
		// Handle definite assignment assertions e.g. {$state.width!}
		if (name.endsWith("!")) {
			name = name.substring(0, name.length - 1);
		}
		reactive = fullyReactive = true;
	}

	if (name === "transition-move" && value == null) {
		// A bare `transition-move` animates moves with the default options
		value = "undefined";
		reactive = fullyReactive = true;
	}

	if (bindShortcut) {
		if (name.startsWith("...")) {
			addError(status, "spread_binding", `A binding can't be a spread`, valueStart, valueEnd);
		}
		name = "&" + name;
	} else if (name.startsWith("&") && value == null) {
		// A bare `&value` would otherwise be rendered as a literal attribute
		addError(
			status,
			"binding_without_value",
			`A binding needs a value e.g. \`${name}={$state.${name.substring(1)}}\` or \`&{$state.${name.substring(1)}}\``,
			valueStart,
			status.i,
		);
	}

	if (value != null && reactive && value.startsWith("...") && name !== value) {
		// A spread goes on its own (`{...attrs}`), not as an attribute's value
		addError(
			status,
			"spread_attribute_value",
			`A spread can't be an attribute's value`,
			valueStart,
			valueEnd,
		);
	}

	return {
		name,
		value,
		reactive,
		fullyReactive,
		span: { start: valueStart, end: valueEnd },
	};
}

/**
 * Consumes a backtick-delimited JavaScript template literal, reusing the
 * script scanner so `${...}` interpolations and nested strings/templates are
 * skipped correctly.
 */
function parseTemplateLiteral(status: ParseStatus): string {
	const start = status.i;
	const end = skipStringOrComment(status.source, start);
	status.i = end === -1 ? start + 1 : end;
	if (status.source[status.i - 1] !== "`") {
		addError(
			status,
			"unclosed_template_literal",
			"Unclosed template literal in attribute",
			start,
			status.i,
		);
	}
	return status.source.substring(start, status.i);
}

function parseAttributeValue(status: ParseStatus): string {
	if (accept('"', status)) {
		const value = consumeUntil('"', status);
		accept('"', status);
		return `"${value}"`;
	} else if (accept("'", status)) {
		const value = consumeUntil("'", status);
		accept("'", status);
		return `'${value}'`;
	} else if (accept("{", status)) {
		const value = parseInlineScript(status);
		return `{${value}}`;
	} else {
		let value = consumeUntil(" \t\r\n>", status);
		// Check whether we've landed at /> and if so, rewind
		if (status.source.substring(status.i - 1, status.i + 1) === "/>") {
			value = value.substring(0, value.length - 1);
			status.i -= 1;
		}
		return value;
	}
}
