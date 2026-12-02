import type SlotRender from "../../../../src/types/SlotRender";

declare function ReactiveNewProp(
	$props: { items: string[]; newItem: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ReactiveNewProp;
