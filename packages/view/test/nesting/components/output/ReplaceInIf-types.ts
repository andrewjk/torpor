import type SlotRender from "../../../../src/types/SlotRender";

declare function ReplaceInIf(
	$props: { counter: number; show: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ReplaceInIf;
