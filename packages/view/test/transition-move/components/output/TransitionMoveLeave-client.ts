import $peek from "../../../../src/watch/$peek";
import $run from "../../../../src/watch/$run";
import t_add_element from "../../../../src/render/addElement";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_animate from "../../../../src/render/addAnimation";
import t_animate_move from "../../../../src/render/animateMove";
import t_child from "../../../../src/render/nodeChild";
import t_class from "../../../../src/render/buildClasses";
import t_fmt from "../../../../src/render/formatText";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_region from "../../../../src/render/newRegion";
import t_rerun_region_effects from "../../../../src/render/rerunRegionEffects";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_list from "../../../../src/render/runList";
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function TransitionMoveLeave(
	$props: any,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	function out() { return { keyframes: [{ opacity: 1 }, { opacity: 0 }] }; }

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
			for (let n of $props.items) {
				t_new_items_1.push({ data: n, key: $peek(() => n) });
			}
			return t_new_items_1;
		},
		(t_item_1, t_before_1) => {
			const t_fragment_1 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 1, `<li>#</li>`);
			const t_root_1 = t_root_el(t_fragment_1);
			const t_li_1 = t_root_1 as HTMLElement;
			const t_text_1 = t_child(t_li_1);
			t_animate_move(t_li_1, undefined);
			const t_trans_out_1 = (out)(t_li_1);
			t_animate(t_li_1, undefined, t_trans_out_1);
			$run(() => {
				const n = t_item_1.data;
				t_li_1.className = t_class("i" + n);
				t_text_1.textContent = t_fmt(n);
			}, undefined, { forVarMask: 1 });
			t_add_element(t_li_1, t_ul_1, t_before_1);
		},
		(t_old_item, t_new_item) => {
			let t_changed_mask = 0;
			if (t_old_item.data !== t_new_item.data) {
				t_old_item.data = t_new_item.data;
				t_changed_mask = 1;
			}
			if (t_changed_mask) t_rerun_region_effects(t_old_item, t_changed_mask);
		},
		true
	);

	t_add_element(t_ul_1, $parent, $anchor);

}
