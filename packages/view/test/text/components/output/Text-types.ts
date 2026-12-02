import type SlotRender from "../../../../src/types/SlotRender";

declare function Text(
	$props: {
		value: string;
		empty: string;
	},
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Text;
