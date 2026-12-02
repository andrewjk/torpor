import type SlotRender from "../../../../src/types/SlotRender";

declare function ClassToggle(
	$props: { active: boolean; emphasis: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ClassToggle;
