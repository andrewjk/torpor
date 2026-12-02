import type SlotRender from "../../../../src/types/SlotRender";

declare function SeqIfs(
	$props: { a: boolean; b: boolean; c: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default SeqIfs;
