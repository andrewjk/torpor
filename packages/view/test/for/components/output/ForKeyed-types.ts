import type SlotRender from "../../../../src/types/SlotRender";

declare function KeyedFor(
	$props: { items: Array<{ id: number, name: string }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default KeyedFor;
