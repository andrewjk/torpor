import type SlotRender from "../../../../src/types/SlotRender";

declare function MountEffectList(
	$props: { items: Array<{ id: number; value: string }> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default MountEffectList;
