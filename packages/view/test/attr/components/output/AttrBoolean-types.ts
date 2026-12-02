import type SlotRender from "../../../../src/types/SlotRender";

declare function AttrBoolean(
	$props: { disabled: boolean; checked: boolean; readonly: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default AttrBoolean;
