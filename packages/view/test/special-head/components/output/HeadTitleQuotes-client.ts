import $run from "../../../../src/watch/$run";
import type SlotRender from "../../../../src/types/SlotRender";

export default function HeadTitleQuotes(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	_$parent?: ParentNode,
	_$anchor?: Node | null,
): void {

	/* Head */
	$run(() => {
		const t_old_title = document.title;
		document.title = "Say \"hi\" `now`";
		return () => document.title = t_old_title;
	});

}
