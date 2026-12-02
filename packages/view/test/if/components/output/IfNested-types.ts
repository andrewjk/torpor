import type SlotRender from "../../../../src/types/SlotRender";

declare function IfNested(
	$props: { counter: number },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default IfNested;
