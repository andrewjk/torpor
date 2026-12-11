import type errorMessages from "../errorMessages";

/**
 * A stable code for each kind of compiler error or warning: the keys of
 * `errorMessages`. Codes never change meaning once released, so tools can
 * match on them, and each has an entry on the docs site (see
 * `compileErrorUrl`).
 */
type CompileErrorCode = keyof typeof errorMessages;

export default CompileErrorCode;

/** The arguments that an error code's message takes. */
export type CompileErrorArgs<C extends CompileErrorCode> = Parameters<(typeof errorMessages)[C]>;
