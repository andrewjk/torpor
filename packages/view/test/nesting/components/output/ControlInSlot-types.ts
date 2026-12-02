import type SlotRender from "../../../../src/types/SlotRender";

declare function ControlInSlot(
	$props: { items: { name: string; visible: boolean }[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ControlInSlot;
