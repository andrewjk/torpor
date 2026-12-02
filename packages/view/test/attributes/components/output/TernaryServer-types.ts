import type SlotRender from "../../../../src/types/SlotRender";

declare function TernaryServer(
	$props: { on: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default TernaryServer;
