import type SlotRender from "../../../../src/types/SlotRender";

declare function AttrNull(
	$props: { title: string | null; label: string | undefined; count: number | null },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default AttrNull;
