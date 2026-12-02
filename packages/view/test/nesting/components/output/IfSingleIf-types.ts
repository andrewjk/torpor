import type SlotRender from "../../../../src/types/SlotRender";

declare function IfSingleIf(
	$props: { outer: boolean, inner: boolean },
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void;
export default IfSingleIf;
