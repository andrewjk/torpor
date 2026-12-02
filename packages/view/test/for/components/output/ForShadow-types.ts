import type SlotRender from "../../../../src/types/SlotRender";

declare function ForShadow(
	$props: { rows: { name: string; ok: boolean; tags: { ok: boolean }[] }[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ForShadow;
