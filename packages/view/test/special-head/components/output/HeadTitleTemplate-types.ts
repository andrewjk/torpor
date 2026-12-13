import type SlotRender from "../../../../src/types/SlotRender";

declare function HeadTitleTemplate(
	$props: { section: string, name?: string, site: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default HeadTitleTemplate;
