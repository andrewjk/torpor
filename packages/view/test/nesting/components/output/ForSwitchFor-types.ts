import type SlotRender from "../../../../src/types/SlotRender";

declare function ForSwitchFor(
	$props: { matrix: number[][]; operation: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForSwitchFor;
