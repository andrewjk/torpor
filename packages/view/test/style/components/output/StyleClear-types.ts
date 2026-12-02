import type SlotRender from "../../../../src/types/SlotRender";

declare function StyleClear(
	$props: { hidden: boolean; color: string | undefined },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default StyleClear;
