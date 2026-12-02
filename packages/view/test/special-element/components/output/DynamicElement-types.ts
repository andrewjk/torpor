import type SlotRender from "../../../../src/types/SlotRender";

declare function DynamicTag(
	$props: { tag: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default DynamicTag;
