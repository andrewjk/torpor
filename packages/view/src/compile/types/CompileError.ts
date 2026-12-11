import type CompileErrorCode from "./CompileErrorCode";

export default interface CompileError {
	/** A stable code for the kind of error (see `compileErrorUrl`). */
	code: CompileErrorCode;
	message: string;
	startIndex: number;
	startLine: number;
	startChar: number;
	endIndex: number;
	endLine: number;
	endChar: number;
}
