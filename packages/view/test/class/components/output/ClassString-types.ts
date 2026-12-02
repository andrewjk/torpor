import type SlotRender from "../../../../src/types/SlotRender";

declare function ClassString(
	$props: { size: string; color: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ClassString;
