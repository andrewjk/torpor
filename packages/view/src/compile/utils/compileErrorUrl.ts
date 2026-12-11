import type CompileErrorCode from "../types/CompileErrorCode";

/**
 * Gets the address of a compiler error's entry in the docs, which explains
 * what causes it and how to fix it.
 *
 * @param code The error's code
 */
export default function compileErrorUrl(code: CompileErrorCode): string {
	return `https://torpor.dev/docs/compiler-errors#${code}`;
}
