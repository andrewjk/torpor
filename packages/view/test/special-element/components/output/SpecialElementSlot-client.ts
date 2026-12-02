import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_dynamic from "../../../../src/render/setDynamicElement";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Element(
	$props: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_comp_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		tag: $props.tag,
	});
	$run(() => {
		t_props_1["tag"] = $props.tag;
	});
	const t_slots_1: Record<string, SlotRender> = {};
	t_slots_1["_"] = (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>,
		$sparent?: ParentNode,
		$sanchor?: Node | null
	) => {
		$sparent = $sparent!;
		$sanchor = $sanchor ?? null;
		const t_fragment_2 = t_fragment($parent.ownerDocument!, t_fragments, 2, ` Hello! `);
		const t_root_2 = t_root(t_fragment_2, true);
		const t_text_1 = t_root_2;
		t_add_fragment(t_fragment_2, $sparent, $sanchor, t_text_1, t_root_2);
	}
	Child(t_props_1, $context, t_slots_1, t_fragment_0, t_comp_anchor_1);

	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Child(
	$props: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<el><!></el>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_element_1 = t_root_0 as HTMLElement;
	let t_slot_anchor_1 = t_anchor(t_child(t_element_1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_element_1, t_slot_anchor_1)
	}
	$run(() => {
		t_element_1 = t_dynamic(t_element_1, $props.tag);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_element_1, t_root_0);

}
