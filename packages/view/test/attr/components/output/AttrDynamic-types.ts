import type SlotRender from "../../../../src/types/SlotRender";

declare function AttrDynamic(
	$props: { id: string; title: string; dataValue: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default AttrDynamic;
