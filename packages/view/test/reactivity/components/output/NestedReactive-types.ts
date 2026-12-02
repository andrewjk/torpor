import type SlotRender from "../../../../src/types/SlotRender";

declare function NestedReactive(
	$props: { user: { name: string; tags: string[] } },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default NestedReactive;
