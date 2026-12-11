import errorMessages from "../errorMessages";
import type CompileError from "../types/CompileError";
import type CompileErrorCode from "../types/CompileErrorCode";
import type { CompileErrorArgs } from "../types/CompileErrorCode";

/**
 * Creates a compiler error (or warning), with its message from
 * `errorMessages`, and its line and character positions in the source.
 *
 * @param code The error's code
 * @param args The arguments for the code's message
 * @param start The start position of the error in the source
 * @param end The end position of the error in the source
 * @param source The source, for line and character positions (which are 0
 * without it, so consumers should rely on `startIndex`)
 */
export default function createCompileError<C extends CompileErrorCode>(
	code: C,
	args: CompileErrorArgs<C>,
	start: number,
	end: number,
	source: string | undefined,
): CompileError {
	const message = (errorMessages[code] as (...args: any[]) => string)(...args);
	let startLine = 0;
	let lastLineStart = 0;
	let i = 0;
	if (source !== undefined) {
		for (; i < start && i < source.length; i++) {
			if (source[i] === "\n") {
				startLine += 1;
				lastLineStart = i + 1;
			}
		}
	}
	const startChar = start - lastLineStart;
	let endLine = startLine;
	if (source !== undefined) {
		for (; i < end && i < source.length; i++) {
			if (source[i] === "\n") {
				endLine += 1;
				lastLineStart = i + 1;
			}
		}
	}
	return {
		code,
		message,
		startIndex: start,
		startLine,
		startChar,
		endIndex: end,
		endLine,
		endChar: end - lastLineStart,
	};
}
