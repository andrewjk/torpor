import type CompileErrorCode from "../../types/CompileErrorCode";
import type { CompileErrorArgs } from "../../types/CompileErrorCode";
import createCompileError from "../../utils/createCompileError";
import type BuildStatus from "./BuildStatus";

/**
 * Adds an error to the build status. Mirrors `parse/utils/addError`, but is
 * used during building (where loop-variable write rules, etc. are enforced).
 *
 * Line/char are derived from `status.options.source` when it is available;
 * when it isn't, they default to 0 and consumers should rely on `startIndex`.
 */
export default function addBuildError<C extends CompileErrorCode>(
	status: BuildStatus,
	code: C,
	args: CompileErrorArgs<C>,
	start: number,
	end: number = start,
): void {
	status.errors.push(createCompileError(code, args, start, end, status.options.source));
}
