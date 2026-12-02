import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Basic(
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
		const t_fragment_2 = t_fragment($parent.ownerDocument!, t_fragments, 2, ` Basic stuff `);
		const t_root_2 = t_root(t_fragment_2, true);
		const t_text_1 = t_root_2;
		t_add_fragment(t_fragment_2, $sparent, $sanchor, t_text_1, t_root_2);
	}
	Header({}, $context, t_slots_1, t_fragment_0, t_comp_anchor_1);

	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Header(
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

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<h2><!></h2>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_h2_1 = t_root_0 as HTMLElement;
	let t_slot_anchor_1 = t_anchor(t_child(t_h2_1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_h2_1, t_slot_anchor_1)
	} else {
		const t_fragment_1 = t_fragment($parent.ownerDocument!, t_fragments, 1, ` Default header... `);
		const t_root_1 = t_root(t_fragment_1, true);
		const t_text_1 = t_root_1;
		t_add_fragment(t_fragment_1, t_h2_1, t_slot_anchor_1, t_text_1, t_root_1);
	}
	t_add_element(t_h2_1, $parent, $anchor);

}
