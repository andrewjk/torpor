import type SlotRender from "../../../../src/types/SlotRender";

declare function VoidElements(
	$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default VoidElements;
