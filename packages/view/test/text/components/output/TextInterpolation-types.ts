import type SlotRender from "../../../../src/types/SlotRender";

declare function TextInterpolation(
	$props: { name: string; count: number; active: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default TextInterpolation;
