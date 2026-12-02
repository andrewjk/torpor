import type SlotRender from "../../../../src/types/SlotRender";

declare function DeepMixed(
	$props: { a: boolean; b: boolean; c: boolean; d: boolean; e: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default DeepMixed;
