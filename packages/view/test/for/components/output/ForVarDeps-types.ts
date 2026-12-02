import type SlotRender from "../../../../src/types/SlotRender";

declare function ForVarDeps(
	$props: { items: Array<{ id: number, a: string, b: string }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForVarDeps;
