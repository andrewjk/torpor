import $peek from "../../../../src/watch/$peek";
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

export default function BindComponentOptional(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ user: undefined as { name: string } | undefined });

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!> <p>#</p> <button>Set user</button>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_comp_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		name: $state.user?.name,
	});
	$run(() => {
		t_props_1["name"] = $state.user?.name;
	});
	$run(() => {
		const t_bind_name = t_props_1["name"];
		const t_target_name = $peek(() => $state.user);
		if (t_target_name != null) t_target_name.name = t_bind_name;
	});
	BindText(t_props_1, $context, undefined, t_fragment_0, t_comp_anchor_1);

	const t_text_1 = t_child(t_skip(t_comp_anchor_1, 2, 1));
	const t_button_1 = t_skip(t_comp_anchor_1, 4, 5) as HTMLButtonElement;
	t_event(t_button_1, "click", () => $state.user = { name: "Alice" });
	$run(() => {
		t_text_1.textContent = `Hello, ${t_fmt($state.user?.name)}`;
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_button_1, t_root_0);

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
