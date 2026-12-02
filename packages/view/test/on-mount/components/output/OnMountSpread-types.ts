import type SlotRender from "../../../../src/types/SlotRender";

declare function OnMountSpread(
	$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default OnMountSpread;
