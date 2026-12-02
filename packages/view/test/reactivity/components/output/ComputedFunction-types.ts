import type SlotRender from "../../../../src/types/SlotRender";

declare function ComputedGetter(
	$props: { count: number },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ComputedGetter;
