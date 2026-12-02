import type SlotRender from "../../../../src/types/SlotRender";

declare function Call(
	$props: { attrs: (kind: string, size: number) => Record<string, any> },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Call;
