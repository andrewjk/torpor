import type SlotRender from "./SlotRender";

/**
 * A component that can be mounted or hydrated. `P` is the type of its props,
 * so that a component made at run time (by a `.ts` module) can declare them,
 * and `torp-check` checks the props it's given in templates.
 */
type Component<P = any> = (
	$parent: ParentNode,
	$anchor: Node | null,
	// NOTE: `any` by default rather than `Record<PropertyKey, any>` so that
	// components which declare props (compiling to a required `$props`) can be
	// passed anywhere a Component is expected
	$props?: P,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
) => void;

export default Component;
