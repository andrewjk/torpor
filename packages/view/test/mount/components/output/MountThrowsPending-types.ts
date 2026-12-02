import type SlotRender from "../../../../src/types/SlotRender";

declare function MountThrowsPending(
	$props: { log: string[], shouldThrow: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default MountThrowsPending;
