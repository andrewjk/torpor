export default interface Diagnostic {
	path: string;
	message: string;
	/** A TypeScript error number, or a Torpor compiler error code */
	code?: number | string;
	range: {
		start: { line: number; character: number };
		end: { line: number; character: number };
	};
	lineText?: string;
}
