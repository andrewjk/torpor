import type SlotRender from "../../../../src/types/SlotRender";

declare function ForAwaitReactive(
	$props: { ids: number[]; loaded: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForAwaitReactive;
