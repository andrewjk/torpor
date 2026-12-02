import type SlotRender from "../../../../src/types/SlotRender";

declare function ClassFalsy(
	$props: { a: boolean; b: boolean; c: number; d: number; e: string; f: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ClassFalsy;
