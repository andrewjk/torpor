import type CompileErrorCode from "../../types/CompileErrorCode";
import type { CompileErrorArgs } from "../../types/CompileErrorCode";
import createCompileError from "../../utils/createCompileError";
import type ParseStatus from "../ParseStatus";

/**
 * Adds an error to the parse status
 *
 * @param status The parse status
 * @param code The error's code, which picks its message from `errorMessages`
 * @param args The arguments for the code's message
 * @param start (Optional) The start position of the error (defaults to the
 * current parse position)
 * @param end (Optional) The end position of the error (defaults to the
 * current parse position)
 */
export default function addError<C extends CompileErrorCode>(
	status: ParseStatus,
	code: C,
	args: CompileErrorArgs<C>,
	start: number = status.i,
	end: number = status.i,
): void {
	status.errors.push(createCompileError(code, args, start, end, status.source));
}
