import type SlotRender from "../../../../src/types/SlotRender";

declare function DevModeWarnOnce(
	$props: { items: Array<{ id: number }>, attach: (el: HTMLElement) => void },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default DevModeWarnOnce;
