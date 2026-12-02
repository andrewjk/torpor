import type SlotRender from "../../../../src/types/SlotRender";

declare function MultipleChildren(
	$props: { text: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default MultipleChildren;
