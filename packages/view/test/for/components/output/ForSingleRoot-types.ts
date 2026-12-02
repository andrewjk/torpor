import type SlotRender from "../../../../src/types/SlotRender";

declare function ForSingleRoot(
	$props: { items: Array<{ id: number, label: string }>, onSelect: (row: { id: number }) => void },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForSingleRoot;
