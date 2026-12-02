import type SlotRender from "../../../../src/types/SlotRender";

declare function BatchTest(
	$props: { a: number; b: number; c: number },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default BatchTest;
