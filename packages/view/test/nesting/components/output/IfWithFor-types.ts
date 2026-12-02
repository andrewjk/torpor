import type SlotRender from "../../../../src/types/SlotRender";

declare function SwitchInIf(
	$props: { items: string[]; toggle: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default SwitchInIf;
