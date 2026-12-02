import type SlotRender from "../../../../src/types/SlotRender";

declare function Fragment(
	$props: { show: boolean; name: string; items: string[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Fragment;
