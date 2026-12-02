import type SlotRender from "../../../../src/types/SlotRender";

declare function Self(
	$props: { level: number },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Self;
