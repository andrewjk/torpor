import type SlotRender from "../../../../src/types/SlotRender";

declare function SpreadAttrs(
	$props: { collapsed: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default SpreadAttrs;
