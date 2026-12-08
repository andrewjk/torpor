export default interface BuildOptions {
	/**
	 * Whether to create the component for server side rendering
	 */
	server?: boolean;
	/**
	 * Whether to create source maps
	 */
	mapped?: boolean;
	/**
	 * Whether to build the client code for type checking only (e.g. by
	 * `@torpor/check`). The output isn't meant to run: the callbacks the
	 * runtime would call later (effects, control branches, list rows, slot
	 * fills) are called in place instead, and `@for` bodies are written
	 * inside the loop, so that TypeScript sees the same control flow as the
	 * template -- narrowing from an `@if` carries into its block, and loop
	 * variables keep their types.
	 */
	check?: boolean;
	/**
	 * Whether to add debugging info etc for development mode
	 */
	dev?: boolean;
	/**
	 * Whether to build a client component that can be hot-reloaded with its
	 * state kept (see `t_hmr_wrap`). Marks where each component's own script
	 * ends, so that only the state it creates is carried over
	 */
	hmr?: boolean;
	/**
	 * If true, fragments will be built with calls to createElement etc. If
	 * false, fragments will be built with innerHTML. Using createElement is a
	 * bit slower, but may be useful in the future for rendering to different
	 * targets
	 */
	useCreateElement?: boolean;
	/**
	 * For internal testing and benchmarking
	 */
	renderFolder?: string;
	/**
	 * Whether to preserve all whitespace text nodes from the template.
	 * When false (the default), whitespace is trimmed Svelte 5-style:
	 * pure-whitespace nodes at the start/end of a container are removed,
	 * and pure-whitespace nodes between siblings are collapsed to a single
	 * space. Whitespace inside `pre`, `textarea`, and `code` is always kept.
	 */
	preserveWhitespace?: boolean;
	/**
	 * The original component source, used to compute line/char positions for
	 * build-time diagnostics. Optional: when omitted, errors still carry
	 * `startIndex`/`endIndex` but line/char default to 0.
	 */
	source?: string;
}
