import type SlotRender from "../../../../src/types/SlotRender";

declare function StatePage(
	$props: any,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default StatePage;
