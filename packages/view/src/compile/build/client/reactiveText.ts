import { skipStringOrComment } from "../../utils/codeScanner";

export interface ReactiveText {
	/**
	 * The text as the body of a template literal (without its backticks),
	 * with each `{expr}` as `${t_fmt(expr)}`
	 */
	code: string;
	/** How many `{expr}` spans the text has */
	count: number;
	/** Where each span's expression starts in `code` */
	offsets: number[];
	/** The length of each span's expression in `code` */
	lengths: number[];
}

/**
 * Turns text with `{expr}` spans into a template literal's body. Braces are
 * counted, and strings, template literals, comments and regexes in an
 * expression are copied as they are, so braces in them (a template literal's
 * `${…}`) don't end it or start another span.
 */
export default function reactiveText(content: string): ReactiveText {
	let code = "";
	let count = 0;
	let start = 0;
	const offsets: number[] = [];
	const lengths: number[] = [];
	let level = 0;
	for (let i = 0; i < content.length; i++) {
		const char = content[i];
		if (char === "{") {
			level++;
			if (level === 1) {
				count += 1;
				code += "${t_fmt(";
				start = code.length;
				offsets.push(start);
				continue;
			}
		} else if (char === "}") {
			level--;
			if (level === 0) {
				lengths.push(code.length - start);
				code += ")";
			}
		} else if (char === "`" && level === 0) {
			// Escape backticks outside of braces, as they will be within a backtick string
			code += "\\";
		} else if (level > 0) {
			const skipped = skipStringOrComment(content, i);
			if (skipped !== -1) {
				// Copy strings, template strings, comments and regex literals
				// into the output as-is
				code += content.substring(i, skipped);
				i = skipped - 1;
				continue;
			}
		}
		code += content[i];
	}
	return { code, count, offsets, lengths };
}
