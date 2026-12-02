import $run from "../../../../src/watch/$run";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_pop_region from "../../../../src/render/popRegion";
import t_push_region from "../../../../src/render/pushRegion";
import t_region from "../../../../src/render/newRegion";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_branch from "../../../../src/render/runControlBranch";
import t_run_control from "../../../../src/render/runControl";
import t_run_list from "../../../../src/render/runList";
import t_skip from "../../../../src/render/nodeSkip";
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ControlInSlot(
	$props: { items: { name: string; visible: boolean }[] },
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
		const t_fragment_2 = t_fragment($parent.ownerDocument!, t_fragments, 2, `<!>`);
		const t_root_2 = t_root(t_fragment_2);
		let t_for_anchor_1 = t_anchor(t_root_2) as HTMLElement;

		/* @for */
		let t_for_region_1 = t_region();
		t_run_list(
			t_for_region_1,
			t_fragment_2,
			t_for_anchor_1,
			() => {
				let t_new_items_1: ListItemSpec[] = [];
				for (let item of $props.items) {
					t_new_items_1.push({ data: { item } });
				}
				return t_new_items_1;
			},
			(t_item_1, t_before_1) => {
				let t_old_region_1 = t_push_region(t_item_1);
				const t_fragment_3 = t_fragment($parent.ownerDocument!, t_fragments, 3, `<!>`);
				const t_root_3 = t_root(t_fragment_3);
				let t_if_anchor_1 = t_anchor(t_root_3) as HTMLElement;

				/* @if */
				const t_if_region_1 = t_region();
				let t_if_index_1 = -1;
				t_run_control(t_if_region_1, t_if_anchor_1, (t_before) => {
					const item = t_item_1.data.item;
					if (item.visible) {
						const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 0);
						if (t_old_region === null) return;
						const t_fragment_4 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 4, `<p>#</p>`);
						const t_root_4 = t_root_el(t_fragment_4);
						const t_p_1 = t_root_4 as HTMLElement;
						const t_text_1 = t_child(t_p_1);
						$run(() => {
							const item = t_item_1.data.item;
							t_text_1.textContent = t_fmt(item.name);
						}, undefined, { forVarMask: 1 });
						t_add_element(t_p_1, t_fragment_3, t_before);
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

				t_add_fragment(t_fragment_3, t_fragment_2, t_before_1, t_if_anchor_1, t_root_3);
				t_pop_region(t_old_region_1);
			},
			(t_old_item, t_new_item) => {
				t_old_item.data.item = t_new_item.data.item;
			}
		);

		t_add_fragment(t_fragment_2, $sparent, $sanchor, t_for_anchor_1, t_root_2);
	}
	Card({}, $context, t_slots_1, t_fragment_0, t_comp_anchor_1);

	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Card(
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

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<div class="card"><h2>Card title</h2> <!></div>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_div_1 = t_root_0 as HTMLDivElement;
	let t_slot_anchor_1 = t_anchor(t_skip(t_child(t_div_1), 2, 1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_div_1, t_slot_anchor_1)
	}
	t_add_element(t_div_1, $parent, $anchor);

}
