import type SlotRender from "../../../../src/types/SlotRender";

declare function ForSort(
	$props: { items: string[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForSort;
