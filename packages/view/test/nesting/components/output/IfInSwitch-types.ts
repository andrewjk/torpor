import type SlotRender from "../../../../src/types/SlotRender";

declare function IfInSwitch(
	$props: { show: boolean; status: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default IfInSwitch;
