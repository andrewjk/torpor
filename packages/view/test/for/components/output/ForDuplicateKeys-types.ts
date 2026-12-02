import type SlotRender from "../../../../src/types/SlotRender";

declare function ForDuplicateKeys(
	$props: { items: Array<{ id: number, label: string }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForDuplicateKeys;
