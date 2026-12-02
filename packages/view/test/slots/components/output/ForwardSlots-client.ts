import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ForwardSlots(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_comp_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @component */
	const t_slots_1: Record<string, SlotRender> = {};
	t_slots_1["_"] = (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>,
		$sparent?: ParentNode,
		$sanchor?: Node | null
	) => {
		$sparent = $sparent!;
		$sanchor = $sanchor ?? null;
		const t_fragment_2 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 2, `<p>default content</p>`);
		const t_root_2 = t_root_el(t_fragment_2);
		const t_p_1 = t_root_2 as HTMLElement;
		t_add_element(t_p_1, $sparent, $sanchor);
	}
	t_slots_1["title"] = (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>,
		$sparent?: ParentNode,
		$sanchor?: Node | null
	) => {
		$sparent = $sparent!;
		$sanchor = $sanchor ?? null;
		const t_fragment_3 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 3, `<h2>outer title</h2>`);
		const t_root_3 = t_root_el(t_fragment_3);
		const t_h2_1 = t_root_3 as HTMLElement;
		t_add_element(t_h2_1, $sparent, $sanchor);
	}
	t_slots_1["footer"] = (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>,
		$sparent?: ParentNode,
		$sanchor?: Node | null
	) => {
		$sparent = $sparent!;
		$sanchor = $sanchor ?? null;
		const t_fragment_4 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 4, `<p>outer footer</p>`);
		const t_root_4 = t_root_el(t_fragment_4);
		const t_p_2 = t_root_4 as HTMLElement;
		t_add_element(t_p_2, $sparent, $sanchor);
	}
	Wrapper({}, $context, t_slots_1, t_fragment_0, t_comp_anchor_1);

	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Wrapper(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_comp_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @component */
	const t_slots_1: Record<string, SlotRender> = { ...($slots) };
	t_slots_1["footer"] = (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>,
		$sparent?: ParentNode,
		$sanchor?: Node | null
	) => {
		$sparent = $sparent!;
		$sanchor = $sanchor ?? null;
		const t_fragment_2 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 2, `<p>wrapper footer</p>`);
		const t_root_2 = t_root_el(t_fragment_2);
		const t_p_1 = t_root_2 as HTMLElement;
		t_add_element(t_p_1, $sparent, $sanchor);
	}
	Inner({}, $context, t_slots_1, t_fragment_0, t_comp_anchor_1);

	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Inner(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<section><!> <!> <!></section>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_section_1 = t_root_0 as HTMLElement;
	let t_slot_anchor_1 = t_anchor(t_child(t_section_1)) as HTMLElement;
	if ($slots && $slots["title"]) {
		$slots["title"](undefined, $context, t_section_1, t_slot_anchor_1)
	}
	let t_slot_anchor_2 = t_anchor(t_skip(t_slot_anchor_1, 2, 1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_section_1, t_slot_anchor_2)
	}
	let t_slot_anchor_3 = t_anchor(t_skip(t_slot_anchor_2, 2, 1)) as HTMLElement;
	if ($slots && $slots["footer"]) {
		$slots["footer"](undefined, $context, t_section_1, t_slot_anchor_3)
	}
	t_add_element(t_section_1, $parent, $anchor);

}
