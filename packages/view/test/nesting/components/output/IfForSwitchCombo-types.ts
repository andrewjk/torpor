import type SlotRender from "../../../../src/types/SlotRender";

declare function IfForSwitchCombo(
	$props: { todos: { text: string; done: boolean; priority: string }[]; filter: string; sort: string },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default IfForSwitchCombo;
