import type SlotRender from "../../../../src/types/SlotRender";

declare function SwitchInsideIfInsideSwitch(
	$props: { level: string; kind: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default SwitchInsideIfInsideSwitch;
