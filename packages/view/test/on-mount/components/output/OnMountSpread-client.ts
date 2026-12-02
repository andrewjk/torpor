import $onmount from "../../../../src/watch/$onmount";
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
import t_pop_region from "../../../../src/render/popRegion";
import t_region from "../../../../src/render/newRegion";
import t_rerun_region_effects from "../../../../src/render/rerunRegionEffects";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_branch from "../../../../src/render/runControlBranch";
import t_run_control from "../../../../src/render/runControl";
import t_run_list from "../../../../src/render/runList";
import t_skip from "../../../../src/render/nodeSkip";
import t_spread from "../../../../src/render/spreadAttributes";
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function OnMountSpread(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ show: true, log: [] as string[] });
	const attrs = {
		class: "spread",
		onmount: (el: HTMLElement) => {
			$state.log.push("mounted " + el.tagName.toLowerCase());
			return () => $state.log.push("cleaned up");
		},
	};

	/* User interface */
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!> <span>explicit</span> <button>hide</button> <ul><!></ul>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_if_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @if */
	const t_if_region_1 = t_region();
	let t_if_index_1 = -1;
	t_run_control(t_if_region_1, t_if_anchor_1, (t_before) => {
		if ($state.show) {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 0);
			if (t_old_region === null) return;
			const t_fragment_1 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 1, `<p>spread</p>`);
			const t_root_1 = t_root_el(t_fragment_1);
			const t_p_1 = t_root_1 as HTMLElement;
			$run(() => {
				t_spread(t_p_1, attrs, [], 0);
			});
			t_add_element(t_p_1, t_fragment_0, t_before);
			t_pop_region(t_old_region);
			t_if_index_1 = 0;
		}
		else {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 1);
			if (t_old_region === null) return;
			t_pop_region(t_old_region);
			t_if_index_1 = 1;
		}
	});

	const t_span_1 = t_skip(t_if_anchor_1, 2, 1) as HTMLSpanElement;
	const t_button_1 = t_skip(t_span_1, 2, 1) as HTMLButtonElement;
	const t_ul_1 = t_skip(t_button_1, 2, 1) as HTMLElement;
	let t_for_anchor_1 = t_anchor(t_child(t_ul_1)) as HTMLElement;

	/* @for */
	let t_for_region_1 = t_region();
	t_run_list(
		t_for_region_1,
		t_ul_1,
		t_for_anchor_1,
		() => {
			let t_new_items_1: ListItemSpec[] = [];
			for (let entry of $state.log) {
				t_new_items_1.push({ data: entry });
			}
			return t_new_items_1;
		},
		(t_item_1, t_before_1) => {
			const t_fragment_2 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 2, `<li>#</li>`);
			const t_root_2 = t_root_el(t_fragment_2);
			const t_li_1 = t_root_2 as HTMLElement;
			const t_text_1 = t_child(t_li_1);
			$run(() => {
				const entry = t_item_1.data;
				t_text_1.textContent = t_fmt(entry);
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

	// @ts-ignore
	$onmount(() => {
		return (() => { $state.log.push("explicit") })(t_span_1);
	});
	t_event(t_button_1, "click", () => $state.show = false);
	$run(() => {
		t_spread(t_span_1, attrs, ["onmount"], 0);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_ul_1, t_root_0);

}
