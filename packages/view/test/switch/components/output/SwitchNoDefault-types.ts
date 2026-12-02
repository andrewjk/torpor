import type SlotRender from "../../../../src/types/SlotRender";

interface Props {
	/** The value to switch on */
	value: number
}

/**
 * A component with a switch statement in it.
 */
declare function Switch(
	$props: Props,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Switch;
