import type SlotRender from "../../../../src/types/SlotRender";

declare function CustomElement(
	$props: {
		label?: string;
		maxCount?: number;
		open?: boolean;
		item?: { name: string };
		onincrement?: (count: number) => void;
		log?: string[];
	},
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default CustomElement;
