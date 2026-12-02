import type SlotRender from "../../../../src/types/SlotRender";

declare function ForNestedKeyed(
	$props: {
		groups: Array<{ id: string, items: Array<{ id: number, label: string }> }>,
	},
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForNestedKeyed;
