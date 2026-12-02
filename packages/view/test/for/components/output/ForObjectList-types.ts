import type SlotRender from "../../../../src/types/SlotRender";

declare function ForObject(
	$props: { fruits: { name: string; color: string }[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForObject;
