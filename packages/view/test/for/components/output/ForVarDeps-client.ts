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
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ForVarDeps(
	$props: { items: Array<{ id: number, a: string, b: string }> },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<ul><!></ul>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_ul_1 = t_root_0 as HTMLElement;
	let t_for_anchor_1 = t_anchor(t_child(t_ul_1)) as HTMLElement;

	/* @for */
	let t_for_region_1 = t_region();
	t_run_list(
		t_for_region_1,
		t_ul_1,
		t_for_anchor_1,
		() => {
			let t_new_items_1: ListItemSpec[] = [];
			for (let { id, a, b } of $props.items) {
				t_new_items_1.push({ data: { id, a, b }, key: $peek(() => id) });
			}
			return t_new_items_1;
		},
		(t_item_1, t_before_1) => {
			const t_fragment_1 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 1, `<li>#</li>`);
			const t_root_1 = t_root_el(t_fragment_1);
			const t_li_1 = t_root_1 as HTMLElement;
			const t_text_1 = t_child(t_li_1);
			$run(() => {
				const a = t_item_1.data.a;
				t_text_1.textContent = t_fmt(a);
			}, undefined, { forVarMask: 2 });
			t_add_element(t_li_1, t_ul_1, t_before_1);
		},
		(t_old_item, t_new_item) => {
			let t_changed_mask = 0;
			if (t_old_item.data.id !== t_new_item.data.id) {
				t_old_item.data.id = t_new_item.data.id;
				t_changed_mask |= 1;
			}
			if (t_old_item.data.a !== t_new_item.data.a) {
				t_old_item.data.a = t_new_item.data.a;
				t_changed_mask |= 2;
			}
			if (t_old_item.data.b !== t_new_item.data.b) {
				t_old_item.data.b = t_new_item.data.b;
				t_changed_mask |= 4;
			}
			if (t_changed_mask) t_rerun_region_effects(t_old_item, t_changed_mask);
		},
		true
	);

	t_add_element(t_ul_1, $parent, $anchor);

}
