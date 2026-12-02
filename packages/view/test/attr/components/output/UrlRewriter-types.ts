import type SlotRender from "../../../../src/types/SlotRender";

declare function Links(
	$props: { href: string; items: string[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Links;
