import type SlotRender from "../../../../src/types/SlotRender";

declare function HtmlUpdate(
	$props: { html: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default HtmlUpdate;
