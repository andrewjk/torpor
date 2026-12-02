import type SlotRender from "../../../../src/types/SlotRender";

declare function DeepAccess(
	$props: { user: { profile: { name: string; address: { city: string } } } },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default DeepAccess;
