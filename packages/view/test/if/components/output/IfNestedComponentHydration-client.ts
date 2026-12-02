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
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_branch from "../../../../src/render/runControlBranch";
import t_run_control from "../../../../src/render/runControl";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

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
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_if_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @if */
	const t_if_region_1 = t_region();
	let t_if_index_1 = -1;
	t_run_control(t_if_region_1, t_if_anchor_1, (t_before) => {
		if (true) {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 0);
			if (t_old_region === null) return;
			const t_fragment_1 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 1, `<div><!></div>`);
			const t_root_1 = t_root_el(t_fragment_1);
			const t_div_1 = t_root_1 as HTMLDivElement;
			let t_slot_anchor_1 = t_anchor(t_child(t_div_1)) as HTMLElement;
			if ($slots && $slots["_"]) {
				$slots["_"](undefined, $context, t_div_1, t_slot_anchor_1)
			}
			t_add_element(t_div_1, t_fragment_0, t_before);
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

	t_add_fragment(t_fragment_0, $parent, $anchor, t_if_anchor_1, t_root_0);

}

function Panel(
	$props: { value: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;
	$context = Object.assign({}, $context);

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_if_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @if */
	const t_if_region_1 = t_region();
	let t_if_index_1 = -1;
	t_run_control(t_if_region_1, t_if_anchor_1, (t_before) => {
		if ($context.st.sel === $props.value) {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 0);
			if (t_old_region === null) return;
			const t_fragment_1 = t_fragment($parent.ownerDocument!, t_fragments, 1, `<!>`);
			const t_root_1 = t_root(t_fragment_1);
			let t_comp_anchor_1 = t_anchor(t_root_1) as HTMLElement;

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
				const t_fragment_3 = t_fragment($parent.ownerDocument!, t_fragments, 3, `#`);
				const t_root_3 = t_root(t_fragment_3, true);
				const t_text_1 = t_root_3;
				$run(() => {
					t_text_1.textContent = `Panel ${t_fmt($props.value)}`;
				});
				t_add_fragment(t_fragment_3, $sparent, $sanchor, t_text_1, t_root_3);
			}
			Inner({}, $context, t_slots_1, t_fragment_1, t_comp_anchor_1);

			t_add_fragment(t_fragment_1, t_fragment_0, t_before, t_comp_anchor_1, t_root_1);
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

	t_add_fragment(t_fragment_0, $parent, $anchor, t_if_anchor_1, t_root_0);

}

export default function IfNestedComponentHydration(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;
	$context = Object.assign({}, $context);

	let st = $watch({ sel: "b" });
	$context.st = st;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<section><p>list</p> <!></section> <button>pick</button>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_comp_parent_1 = t_root_0 as HTMLElement;
	let t_comp_anchor_1 = t_anchor(t_skip(t_child(t_comp_parent_1), 2, 1)) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		value: "b" as const,
	});
	Panel(t_props_1, $context, undefined, t_comp_parent_1, t_comp_anchor_1);

	const t_button_1 = t_skip(t_comp_parent_1, 2, 1) as HTMLButtonElement;
	t_event(t_button_1, "click", () => st.sel = "a");
	t_add_fragment(t_fragment_0, $parent, $anchor, t_button_1, t_root_0);

}
