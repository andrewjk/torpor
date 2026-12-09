/**
 * Pack options shared by the published packages, to keep what they install
 * small:
 *
 * - No source maps (or declaration maps): they're only for stepping through
 *   Torpor's own code, and the dist isn't minified, so its stack traces can be
 *   read without them
 * - No JSDoc comments in the JS, as the `.d.mts` files carry them for editors.
 *   Annotations (`@__PURE__` etc.) stay, so bundlers can still tree-shake, and
 *   so do legal comments
 */
export const packOptions = {
	sourcemap: false,
	// (Declaration maps would otherwise follow tsconfig's `declarationMap`,
	// which the workspace keeps on for go-to-definition between packages)
	dts: { sourcemap: false },
	outputOptions: {
		comments: { legal: true, annotation: true, jsdoc: false },
	},
} as const;
