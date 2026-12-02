import type SlotRender from "../../../../src/types/SlotRender";

declare function ForWithIfElse(
	$props: { tabs: string[]; activeTab: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForWithIfElse;
