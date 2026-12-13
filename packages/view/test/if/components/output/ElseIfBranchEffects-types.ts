import type SlotRender from "../../../../src/types/SlotRender";

declare function ElseIfBranchEffects(
	$props: { creating: boolean, project?: { items: string[] } },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ElseIfBranchEffects;
