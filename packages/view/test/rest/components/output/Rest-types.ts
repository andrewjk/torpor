import type SlotRender from "../../../../src/types/SlotRender";

declare function Parent(
	$parent: ParentNode,
	$anchor: Node | null,
	$props: { title: string; extra?: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
): void;
export default Parent;
