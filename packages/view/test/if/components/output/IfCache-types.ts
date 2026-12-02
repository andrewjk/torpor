import type SlotRender from "../../../../src/types/SlotRender";

declare function IfCache(
	$props: { counter: number, i: number },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default IfCache;
