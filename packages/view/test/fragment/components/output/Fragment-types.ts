import type SlotRender from "../../../../src/types/SlotRender";

declare function Fragment(
	$parent: ParentNode,
	$anchor: Node | null,
	$props: { show: boolean; name: string; items: string[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
): void;
export default Fragment;
