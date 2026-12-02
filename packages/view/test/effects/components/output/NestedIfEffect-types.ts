import type SlotRender from "../../../../src/types/SlotRender";

declare function NestedIf(
	$props: { condition: boolean, counter: number },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default NestedIf;
