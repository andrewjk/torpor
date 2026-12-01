import type SlotRender from "../../../../src/types/SlotRender";

declare function Leaf(
	$parent: ParentNode,
	$anchor: Node | null,
	$props: { name: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
): void;
export default Leaf;
