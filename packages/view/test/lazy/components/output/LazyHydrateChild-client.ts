import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_child from "../../../../src/render/nodeChild";
import t_event from "../../../../src/render/addEvent";
import t_fmt from "../../../../src/render/formatText";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root_el from "../../../../src/render/nodeRootElement";
import type SlotRender from "../../../../src/types/SlotRender";

export default function DeferredChild(
	$props: { name: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ count: 0 });

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<button>#</button>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_button_1 = t_root_0 as HTMLButtonElement;
	const t_text_1 = t_child(t_button_1);
	t_event(t_button_1, "click", () => $state.count++);
	$run(() => {
		t_text_1.textContent = `${t_fmt($props.name)} ${t_fmt($state.count)}`;
	});
	t_add_element(t_button_1, $parent, $anchor);

}
