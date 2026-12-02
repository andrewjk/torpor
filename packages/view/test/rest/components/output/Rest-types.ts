import type SlotRender from "../../../../src/types/SlotRender";

declare function Parent(
	$props: { title: string; extra?: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Parent;
