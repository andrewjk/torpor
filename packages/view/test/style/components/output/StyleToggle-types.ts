import type SlotRender from "../../../../src/types/SlotRender";

declare function StyleToggle(
	$props: { active: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default StyleToggle;
