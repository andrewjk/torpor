import type SlotRender from "../../../../src/types/SlotRender";

declare function ConstRow(
	$props: { rows: { id: number; name: string }[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ConstRow;
