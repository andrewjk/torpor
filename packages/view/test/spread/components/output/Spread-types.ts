import type SlotRender from "../../../../src/types/SlotRender";

declare function Scoped(
	$parent: ParentNode,
	$anchor: Node | null,
	$props: { attrs: Record<string, any> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
): void;
export default Scoped;
