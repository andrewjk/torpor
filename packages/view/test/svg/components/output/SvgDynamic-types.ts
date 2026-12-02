import type SlotRender from "../../../../src/types/SlotRender";

declare function SvgDynamic(
	$props: { type: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default SvgDynamic;
