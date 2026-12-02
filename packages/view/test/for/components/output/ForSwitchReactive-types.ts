import type SlotRender from "../../../../src/types/SlotRender";

declare function ForSwitchReactive(
	$props: { items: Array<{ id: number, status: string }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForSwitchReactive;
