import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_event from "../../../../src/render/addEvent";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function BindShortcut(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ name: "Alice", value: "Carol" });

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!> <p>#</p> <input> <span>#</span>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_comp_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		name: $state.name,
	});
	$run(() => {
		t_props_1["name"] = $state.name;
	});
	$run(() => {
		$state.name = t_props_1["name"];
	});
	BindText(t_props_1, $context, undefined, t_fragment_0, t_comp_anchor_1);

	const t_text_1 = t_child(t_skip(t_comp_anchor_1, 2, 1));
	const t_input_1 = t_skip(t_comp_anchor_1, 4, 5) as HTMLInputElement;
	const t_span_1 = t_skip(t_input_1, 2, 1) as HTMLSpanElement;
	const t_text_2 = t_child(t_span_1);
	$run(() => {
		t_input_1.value = String($state.value || "");
	});
	t_event(t_input_1, "input", (e) => $state.value = e.target.value);
	$run(() => {
		t_text_1.textContent = `Hello, ${t_fmt($state.name)}`;
	});
	$run(() => {
		t_text_2.textContent = `Hi, ${t_fmt($state.value)}`;
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_span_1, t_root_0);

}

function BindText(
	$props: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<input>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_input_1 = t_root_0 as HTMLInputElement;
	$run(() => {
		t_input_1.value = String($props.name || "");
	});
	t_event(t_input_1, "input", (e) => $props.name = e.target.value);
	t_add_element(t_input_1, $parent, $anchor);

}
