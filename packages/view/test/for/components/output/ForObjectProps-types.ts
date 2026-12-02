import type SlotRender from "../../../../src/types/SlotRender";

declare function ForObjectProps(
	$props: { items: { id: number; name: string; active: boolean }[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForObjectProps;
