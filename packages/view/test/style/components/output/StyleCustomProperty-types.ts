import type SlotRender from "../../../../src/types/SlotRender";

declare function StyleCustomProp(
	$props: { styleVar: string; customProp: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default StyleCustomProp;
