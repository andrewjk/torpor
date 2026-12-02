import type SlotRender from "../../../../src/types/SlotRender";

declare function SpecialElementAttrs(
	$props: { tag: string; content: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default SpecialElementAttrs;
