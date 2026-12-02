import type SlotRender from "../../../../src/types/SlotRender";

declare function App(
	$props: { items: string[] },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default App;
