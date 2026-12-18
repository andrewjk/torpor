import type SlotRender from "../../../../src/types/SlotRender";

declare function ServerAwaitConcurrent(
	$props: { name: string, delay: number },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default ServerAwaitConcurrent;
