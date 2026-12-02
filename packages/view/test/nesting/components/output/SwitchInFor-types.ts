import type SlotRender from "../../../../src/types/SlotRender";

declare function SwitchInFor(
	$props: { items: { name: string; type: string }[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default SwitchInFor;
