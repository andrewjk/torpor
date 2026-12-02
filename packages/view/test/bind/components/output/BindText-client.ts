import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_fragment from "../../../../src/render/addFragment";
import t_child from "../../../../src/render/nodeChild";
import t_event from "../../../../src/render/addEvent";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function BindText(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ name: "Alice", selected: 1 });

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<input> <select><option value=0>First</option><option value=1>Second</option><option value=2>Third</option></select> <p>#</p> <p>#</p>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_input_1 = t_root_0 as HTMLInputElement;
	const t_select_1 = t_skip(t_input_1, 2, 1) as HTMLSelectElement;
	const t_text_1 = t_child(t_skip(t_select_1, 2, 1));
	const t_p_1 = t_skip(t_select_1, 4, 5) as HTMLElement;
	const t_text_2 = t_child(t_p_1);
	$run(() => {
		t_input_1.value = String($state.name || "");
	});
	t_event(t_input_1, "input", (e) => $state.name = e.target.value);
	$run(() => {
		t_select_1.value = String($state.selected || "");
	});
	t_event(t_select_1, "change", (e) => $state.selected = e.target.value);
	$run(() => {
		t_text_1.textContent = `Hello, ${t_fmt($state.name)}`;
	});
	$run(() => {
		t_text_2.textContent = `You have selected, ${t_fmt($state.selected)}`;
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_p_1, t_root_0);

}
