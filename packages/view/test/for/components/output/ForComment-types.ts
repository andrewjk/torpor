import type SlotRender from "../../../../src/types/SlotRender";

declare function ForComment(
	$props: { items: string[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForComment;
