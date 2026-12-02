import type SlotRender from "../../../../src/types/SlotRender";

declare function Component(
	$props: { item: { name: string } | undefined },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Component;
