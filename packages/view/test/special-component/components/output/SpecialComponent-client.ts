import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_pop_region from "../../../../src/render/popRegion";
import t_region from "../../../../src/render/newRegion";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_branch from "../../../../src/render/runControlBranch";
import t_run_control from "../../../../src/render/runControl";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Component(
	$props: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let components: Record<PropertyKey, any> = {
		BigTitle,
		SmallTitle
	};

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_replace_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @replace */
	const t_replace_region_1 = t_region();
	let t_replace_key_1: unknown;
	let t_replace_index_1 = -1;
	t_run_control(t_replace_region_1, t_replace_anchor_1, (t_before) => {
		const t_replace_value = (components[$props.self]);
		const t_replace_old_index = t_replace_index_1;
		if (t_replace_old_index === -1 || !Object.is(t_replace_value, t_replace_key_1)) {
			t_replace_key_1 = t_replace_value;
			t_replace_index_1 = t_replace_old_index === 0 ? 1 : 0;
		}
		const t_old_region = t_run_branch(t_replace_region_1, t_replace_old_index, t_replace_index_1);
		if (t_old_region === null) return;
		const t_fragment_1 = t_fragment($parent.ownerDocument!, t_fragments, 1, `<!>`);
		const t_root_1 = t_root(t_fragment_1);
		let t_comp_anchor_1 = t_anchor(t_root_1) as HTMLElement;

		/* @component */
		let t_props_1 = $watch({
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
			const t_fragment_3 = t_fragment($parent.ownerDocument!, t_fragments, 3, ` Hello! `);
			const t_root_3 = t_root(t_fragment_3, true);
			const t_text_1 = t_root_3;
			t_add_fragment(t_fragment_3, $sparent, $sanchor, t_text_1, t_root_3);
		}
		components[$props.self](t_props_1, $context, t_slots_1, t_fragment_1, t_comp_anchor_1);

		t_add_fragment(t_fragment_1, t_fragment_0, t_before, t_comp_anchor_1, t_root_1);
		t_pop_region(t_old_region);
	});

	t_add_fragment(t_fragment_0, $parent, $anchor, t_replace_anchor_1, t_root_0);

}

function BigTitle(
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

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<h2><!></h2>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_h2_1 = t_root_0 as HTMLElement;
	let t_slot_anchor_1 = t_anchor(t_child(t_h2_1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_h2_1, t_slot_anchor_1)
	}
	t_add_element(t_h2_1, $parent, $anchor);

}

function SmallTitle(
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

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<h6><!></h6>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_h6_1 = t_root_0 as HTMLElement;
	let t_slot_anchor_1 = t_anchor(t_child(t_h6_1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_h6_1, t_slot_anchor_1)
	}
	t_add_element(t_h6_1, $parent, $anchor);

}
