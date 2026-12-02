import type SlotRender from "../../../../src/types/SlotRender";

declare function OnmountOnce(
	$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default OnmountOnce;
