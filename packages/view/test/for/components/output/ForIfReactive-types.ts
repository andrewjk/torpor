import type SlotRender from "../../../../src/types/SlotRender";

declare function ForIfReactive(
	$props: { todos: Array<{ id: number, done: boolean }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForIfReactive;
