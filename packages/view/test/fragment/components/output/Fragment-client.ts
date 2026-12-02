import $run from "../../../../src/watch/$run";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_next from "../../../../src/render/nodeNext";
import t_pop_region from "../../../../src/render/popRegion";
import t_region from "../../../../src/render/newRegion";
import t_rerun_region_effects from "../../../../src/render/rerunRegionEffects";
import t_root from "../../../../src/render/nodeRoot";
import t_run_branch from "../../../../src/render/runControlBranch";
import t_run_control from "../../../../src/render/runControl";
import t_run_list from "../../../../src/render/runList";
import t_skip from "../../../../src/render/nodeSkip";
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Fragment(
	$props: { show: boolean; name: string; items: string[] },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p><!></p> <ul><!></ul>#`);
	const t_root_0 = t_root(t_fragment_0);
	const t_if_parent_1 = t_root_0 as HTMLElement;
	let t_if_anchor_1 = t_anchor(t_child(t_if_parent_1)) as HTMLElement;

	/* @if */
	const t_if_region_1 = t_region();
	let t_if_index_1 = -1;
	t_run_control(t_if_region_1, t_if_anchor_1, (t_before) => {
		if ($props.show) {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 0);
			if (t_old_region === null) return;
			const t_fragment_1 = t_fragment($parent.ownerDocument!, t_fragments, 1, `#`);
			const t_root_1 = t_root(t_fragment_1, true);
			const t_text_1 = t_root_1;
			$run(() => {
				t_text_1.textContent = `Hello, ${t_fmt($props.name)}! `;
			});
			t_add_fragment(t_fragment_1, t_if_parent_1, t_before, t_text_1, t_root_1);
			t_pop_region(t_old_region);
			t_if_index_1 = 0;
		}
		else {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 1);
			if (t_old_region === null) return;
			const t_fragment_2 = t_fragment($parent.ownerDocument!, t_fragments, 2, `Goodbye <b>#</b>`);
			const t_root_2 = t_root(t_fragment_2, true);
			const t_b_1 = t_next(t_root_2) as HTMLElement;
			const t_text_2 = t_child(t_b_1);
			$run(() => {
				t_text_2.textContent = t_fmt($props.name);
			});
			t_add_fragment(t_fragment_2, t_if_parent_1, t_before, t_b_1, t_root_2);
			t_pop_region(t_old_region);
			t_if_index_1 = 1;
		}
	});

	const t_for_parent_1 = t_skip(t_if_parent_1, 2, 1) as HTMLElement;
	let t_for_anchor_1 = t_anchor(t_child(t_skip(t_if_parent_1, 2, 1))) as HTMLElement;

	/* @for */
	let t_for_region_1 = t_region();
	t_run_list(
		t_for_region_1,
		t_for_parent_1,
		t_for_anchor_1,
		() => {
			let t_new_items_1: ListItemSpec[] = [];
			for (let item of $props.items) {
				t_new_items_1.push({ data: item });
			}
			return t_new_items_1;
		},
		(t_item_1, t_before_1) => {
			const t_fragment_3 = t_fragment($parent.ownerDocument!, t_fragments, 3, `<li>#</li>, `);
			const t_root_3 = t_root(t_fragment_3);
			const t_text_3 = t_child(t_root_3);
			const t_text_4 = t_next(t_root_3, true);
			$run(() => {
				const item = t_item_1.data;
				t_text_3.textContent = t_fmt(item);
			}, undefined, { forVarMask: 1 });
			t_add_fragment(t_fragment_3, t_for_parent_1, t_before_1, t_text_4, t_root_3);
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

	const t_text_5 = t_skip(t_if_parent_1, 3, 5);
	$run(() => {
		t_text_5.textContent = `Root ${t_fmt($props.name)}`;
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_text_5, t_root_0);

}
