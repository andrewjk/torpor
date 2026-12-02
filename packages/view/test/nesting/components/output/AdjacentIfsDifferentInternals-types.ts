import type SlotRender from "../../../../src/types/SlotRender";

declare function AdjacentIfsFor(
	$props: { a: boolean; b: boolean; c: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default AdjacentIfsFor;
