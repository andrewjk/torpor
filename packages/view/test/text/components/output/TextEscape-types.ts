import type SlotRender from "../../../../src/types/SlotRender";

declare function TextEscape(
	$props: { code: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default TextEscape;
