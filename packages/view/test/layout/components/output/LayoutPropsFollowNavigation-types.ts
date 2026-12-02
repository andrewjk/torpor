import type SlotRender from "../../../../src/types/SlotRender";

declare function Layout(
	$props: any,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default Layout;
