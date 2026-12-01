import type SlotRender from "../../../../src/types/SlotRender";

declare function Greeting(
	$parent: ParentNode,
	$anchor: Node | null,
	$props: { greeting: string; name: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
): void;
export default Greeting;
