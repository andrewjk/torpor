import type SlotRender from "./SlotRender";

/**
 * A component that can be mounted or hydrated. `P` is the type of its props,
 * so that a component made at run time (by a `.ts` module) can declare them,
 * and `torp-check` checks the props it's given in templates.
 *
 * The params are the same as a server component's -- props, context and slots
 * -- followed by where to render, so that code which calls a component (to
 * wrap it, say) works in both builds: the server's ignores the extra params.
 */
type Component<P = any> = (
	// NOTE: `any` by default rather than `Record<PropertyKey, any>` so that
	// components which declare props (compiling to a required `$props`) can be
	// passed anywhere a Component is expected
	$props: P,
	$context: Record<PropertyKey, any> | undefined,
	$slots: Record<string, SlotRender> | undefined,
	$parent: ParentNode,
	$anchor: Node | null,
) => void;

export default Component;
