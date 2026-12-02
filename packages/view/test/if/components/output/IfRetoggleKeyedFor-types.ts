import type SlotRender from "../../../../src/types/SlotRender";

declare function IfRetoggle(
	$props: { mounted: boolean; sections: Record<string, { tabs: { id: number; text: string }[] }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default IfRetoggle;
