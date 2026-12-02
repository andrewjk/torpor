import type SlotRender from "../../../../src/types/SlotRender";

declare function ForOptionalChaining(
	$props: {
		items: { name: string; hasChildren?: boolean }[]
	},
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForOptionalChaining;
