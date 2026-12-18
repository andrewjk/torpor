import type SlotRender from "../../../../src/types/SlotRender";

declare function ConstDroppedRead(
	$props: { view: { state: string; pending?: string } },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ConstDroppedRead;
