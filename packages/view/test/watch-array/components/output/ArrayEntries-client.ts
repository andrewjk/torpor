import $peek from "../../../../src/watch/$peek";
import $run from "../../../../src/watch/$run";
import t_add_element from "../../../../src/render/addElement";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_region from "../../../../src/render/newRegion";
import t_rerun_region_effects from "../../../../src/render/rerunRegionEffects";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_list from "../../../../src/render/runList";
import t_skip from "../../../../src/render/nodeSkip";
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ArrayEntries(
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

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<section><p>^</p> <!> <p>$</p></section>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_section_1 = t_root_0 as HTMLElement;
	let t_for_anchor_1 = t_anchor(t_skip(t_child(t_section_1), 2, 1)) as HTMLElement;

	/* @for */
	let t_for_region_1 = t_region();
	t_run_list(
		t_for_region_1,
		t_section_1,
		t_for_anchor_1,
		() => {
			let t_new_items_1: ListItemSpec[] = [];
			for (let [i, item] of $props.items.entries()) {
				t_new_items_1.push({ data: { i, item }, key: $peek(() => item.id) });
			}
			return t_new_items_1;
		},
		(t_item_1, t_before_1) => {
			const t_fragment_1 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 1, `<span>#</span>`);
			const t_root_1 = t_root_el(t_fragment_1);
			const t_span_1 = t_root_1 as HTMLSpanElement;
			const t_text_1 = t_child(t_span_1);
			$run(() => {
				const i = t_item_1.data.i;
				const item = t_item_1.data.item;
				t_text_1.textContent = ` ${t_fmt(i > 0 ? ", " : "")} ${t_fmt(item.text)} `;
			}, undefined, { forVarMask: 3 });
			t_add_element(t_span_1, t_section_1, t_before_1);
		},
		(t_old_item, t_new_item) => {
			let t_changed_mask = 0;
			if (t_old_item.data.i !== t_new_item.data.i) {
				t_old_item.data.i = t_new_item.data.i;
				t_changed_mask |= 1;
			}
			if (t_old_item.data.item !== t_new_item.data.item) {
				t_old_item.data.item = t_new_item.data.item;
				t_changed_mask |= 2;
			}
			if (t_changed_mask) t_rerun_region_effects(t_old_item, t_changed_mask);
		},
		true
	);

	t_add_element(t_section_1, $parent, $anchor);

}
