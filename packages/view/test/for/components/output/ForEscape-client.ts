import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_attribute from "../../../../src/render/setAttribute";
import t_child from "../../../../src/render/nodeChild";
import t_event from "../../../../src/render/addEvent";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_region from "../../../../src/render/newRegion";
import t_rerun_region_effects from "../../../../src/render/rerunRegionEffects";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_list from "../../../../src/render/runList";
import t_skip from "../../../../src/render/nodeSkip";
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ForEscape(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ things: ["a", "b", "c", "d", "e"] })

	/* User interface */
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<section><!></section>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_section_1 = t_root_0 as HTMLElement;
	let t_for_anchor_1 = t_anchor(t_child(t_section_1)) as HTMLElement;

	/* @for */
	let t_for_region_1 = t_region();
	t_run_list(
		t_for_region_1,
		t_section_1,
		t_for_anchor_1,
		() => {
			let t_new_items_1: ListItemSpec[] = [];
			for (let i = 0; i < $state.things.length; i++) {
				t_new_items_1.push({ data: i });
			}
			return t_new_items_1;
		},
		(t_item_1, t_before_1) => {
			const t_fragment_1 = t_fragment($parent.ownerDocument!, t_fragments, 1, `<p>#</p> <div data-testid=""></div> <div data-testid=""></div> <div data-testid=""></div> <input>`);
			const t_root_1 = t_root(t_fragment_1);
			const t_text_1 = t_child(t_root_1);
			const t_div_1 = t_skip(t_root_1, 2, 1) as HTMLDivElement;
			const t_div_2 = t_skip(t_div_1, 2, 1) as HTMLDivElement;
			const t_div_3 = t_skip(t_div_2, 2, 1) as HTMLDivElement;
			const t_input_1 = t_skip(t_div_3, 2, 1) as HTMLInputElement;
			$run(() => {
				const i = t_item_1.data;
				t_input_1.value = String($state.things[i] || "");
			}, undefined, { forVarMask: 1 });
			t_event(t_input_1, "input", (e) => {
				const i = t_item_1.data;
				return $state.things[i] = e.target.value
			});
			$run(() => {
				const i = t_item_1.data;
				t_text_1.textContent = t_fmt($state.things[i]);
			}, undefined, { forVarMask: 1 });
			$run(() => {
				const i = t_item_1.data;
				t_attribute(t_div_1, "data-testid", `input1-${i}`);
				t_attribute(t_div_1, "name", i);
				t_attribute(t_div_2, "data-testid", `input2-${i}`);
				t_attribute(t_div_2, "name", `${i}`);
				t_attribute(t_div_3, "data-testid", `input3-${i}`);
			}, undefined, { forVarMask: 1 });
			$run(() => {
				const i = t_item_1.data;
				t_attribute(t_div_3, "name", $state.things[i]);
			}, undefined, { forVarMask: 1 });
			$run(() => {
				const i = t_item_1.data;
				t_attribute(t_input_1, "name", `${i}`);
			}, undefined, { forVarMask: 1 });
			t_add_fragment(t_fragment_1, t_section_1, t_before_1, t_input_1, t_root_1);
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

	t_add_element(t_section_1, $parent, $anchor);

}
