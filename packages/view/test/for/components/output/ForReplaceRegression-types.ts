import type SlotRender from "../../../../src/types/SlotRender";

declare function ForReplace(
	$props: { items: Array<{ id: number, name: string }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForReplace;
