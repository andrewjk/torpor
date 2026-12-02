import type SlotRender from "../../../../src/types/SlotRender";

declare function PropsTrailingComma(

	$props: {
		name: string;
	},
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default PropsTrailingComma;
