import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function NestedComponent(
	$props: { parentName: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<h1>#</h1> <!>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_text_1 = t_child(t_root_0);
	let t_comp_anchor_1 = t_anchor(t_skip(t_root_0, 2, 1)) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		name: $props.parentName,
	});
	$run(() => {
		t_props_1["name"] = $props.parentName;
	});
	const t_slots_1: Record<string, SlotRender> = {};
	t_slots_1["_"] = (
		_$slot?: Record<PropertyKey, any>,
		$context?: Record<PropertyKey, any>,
		$sparent?: ParentNode,
		$sanchor?: Node | null
	) => {
		$sparent = $sparent!;
		$sanchor = $sanchor ?? null;
		const t_fragment_2 = t_fragment($parent.ownerDocument!, t_fragments, 2, `<!>`);
		const t_root_2 = t_root(t_fragment_2);
		let t_comp_anchor_2 = t_anchor(t_root_2) as HTMLElement;

		/* @component */
		let t_props_2 = $watch({
			name: $props.parentName,
		});
		$run(() => {
			t_props_2["name"] = $props.parentName;
		});
		Child(t_props_2, $context, undefined, t_fragment_2, t_comp_anchor_2);

		t_add_fragment(t_fragment_2, $sparent, $sanchor, t_comp_anchor_2, t_root_2);
	}
	Parent(t_props_1, $context, t_slots_1, t_fragment_0, t_comp_anchor_1);

	$run(() => {
		t_text_1.textContent = t_fmt($props.parentName);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Parent(
	$props: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<div><p>#</p> <!></div>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_div_1 = t_root_0 as HTMLDivElement;
	const t_text_1 = t_child(t_child(t_div_1));
	let t_slot_anchor_1 = t_anchor(t_skip(t_child(t_div_1), 2, 1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_div_1, t_slot_anchor_1)
	}
	$run(() => {
		t_text_1.textContent = `Parent: ${t_fmt($props.name)}`;
	});
	t_add_element(t_div_1, $parent, $anchor);

}

function Child(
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

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<p>#</p>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_p_1 = t_root_0 as HTMLElement;
	const t_text_1 = t_child(t_p_1);
	$run(() => {
		t_text_1.textContent = `Child: ${t_fmt($props.name)}`;
	});
	t_add_element(t_p_1, $parent, $anchor);

}
