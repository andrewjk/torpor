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
import t_run_try from "../../../../src/render/runTry";
import t_skip from "../../../../src/render/nodeSkip";
import type ListItemSpec from "../../../../src/types/ListItemSpec";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ConstReactive(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({
		n: 1,
		show: true,
		path: "/w/b2",
		items: [{ id: 1, name: "a" }, { id: 2, name: "b" }],
		clicked: "",
	});

	/* User interface */
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p id="split">#</p> <p id="chain">#</p> <!> <button id="read">read</button> <p id="clicked">#</p> <!> <!> <ul><!></ul> <!> <!> <button id="go">go</button>`);
	const t_root_0 = t_root(t_fragment_0);
	/* @const */
	const [, section, id] = $state.path.split("/");
	/* @const */
	const doubled = $state.n * 2;
	/* @const */
	const quadrupled = doubled * 2;
	/* @const */
	const big = $state.items.filter((item) => item.id >= $state.n);
	const t_text_1 = t_child(t_root_0);
	const t_text_2 = t_child(t_skip(t_root_0, 2, 1));
	let t_comp_anchor_1 = t_anchor(t_skip(t_root_0, 4, 5)) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		value: doubled,
	});
	$run(() => {
		const doubled = $state.n * 2;
		t_props_1["value"] = doubled;
	});
	Child(t_props_1, $context, undefined, t_fragment_0, t_comp_anchor_1);

	const t_button_1 = t_skip(t_comp_anchor_1, 2, 1) as HTMLButtonElement;
	const t_text_3 = t_child(t_skip(t_button_1, 2, 1));
	let t_if_anchor_1 = t_anchor(t_skip(t_button_1, 4, 5)) as HTMLElement;

	/* @if */
	const t_if_region_1 = t_region();
	let t_if_index_1 = -1;
	t_run_control(t_if_region_1, t_if_anchor_1, (t_before) => {
		if ($state.show) {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 0);
			if (t_old_region === null) return;
			const t_fragment_1 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 1, `<p id="in-if">#</p>`);
			const t_root_1 = t_root_el(t_fragment_1);
			/* @const */
			const tripled = $state.n * 3;
			const t_p_1 = t_root_1 as HTMLElement;
			const t_text_4 = t_child(t_p_1);
			$run(() => {
				const tripled = $state.n * 3;
				t_text_4.textContent = t_fmt(tripled);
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

	let t_switch_anchor_1 = t_anchor(t_skip(t_if_anchor_1, 2, 1)) as HTMLElement;

	/* @switch */
	const t_switch_region_1 = t_region();
	let t_switch_index_1 = -1;
	t_run_control(t_switch_region_1, t_switch_anchor_1, (t_before) => {
		const doubled = $state.n * 2;
		switch (doubled) {
			case 2: {
				const t_old_region = t_run_branch(t_switch_region_1, t_switch_index_1, 0);
				if (t_old_region === null) return;
				const t_fragment_2 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 2, `<p id="switch">two</p>`);
				const t_root_2 = t_root_el(t_fragment_2);
				const t_p_2 = t_root_2 as HTMLElement;
				t_add_element(t_p_2, t_fragment_0, t_before);
				t_pop_region(t_old_region);
				t_switch_index_1 = 0;
				break;
			}
			default: {
				const t_old_region = t_run_branch(t_switch_region_1, t_switch_index_1, 1);
				if (t_old_region === null) return;
				const t_fragment_3 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 3, `<p id="switch">other</p>`);
				const t_root_3 = t_root_el(t_fragment_3);
				const t_p_3 = t_root_3 as HTMLElement;
				t_add_element(t_p_3, t_fragment_0, t_before);
				t_pop_region(t_old_region);
				t_switch_index_1 = 1;
				break;
			}
		}
	});

	const t_for_parent_1 = t_skip(t_switch_anchor_1, 2, 1) as HTMLElement;
	let t_for_anchor_1 = t_anchor(t_child(t_skip(t_switch_anchor_1, 2, 1))) as HTMLElement;

	/* @for */
	let t_for_region_1 = t_region();
	t_run_list(
		t_for_region_1,
		t_for_parent_1,
		t_for_anchor_1,
		() => {
			let t_new_items_1: ListItemSpec[] = [];
			const [, section, id] = $state.path.split("/");
			const big = $state.items.filter((item) => item.id >= $state.n);
			for (let item of big) {
				t_new_items_1.push({ data: item });
			}
			return t_new_items_1;
		},
		(t_item_1, t_before_1) => {
			const doubled = $state.n * 2;
			const item = t_item_1.data;
			const t_fragment_4 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 4, `<li>#</li>`);
			const t_root_4 = t_root_el(t_fragment_4);
			/* @const */
			const label = item.name.toUpperCase() + doubled;
			const t_li_1 = t_root_4 as HTMLElement;
			const t_text_5 = t_child(t_li_1);
			$run(() => {
				const doubled = $state.n * 2;
				const item = t_item_1.data;
				const label = item.name.toUpperCase() + doubled;
				t_text_5.textContent = t_fmt(label);
			}, undefined, { forVarMask: 1 });
			t_add_element(t_li_1, t_for_parent_1, t_before_1);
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

	let t_if_anchor_2 = t_anchor(t_skip(t_switch_anchor_1, 4, 5)) as HTMLElement;

	/* @if */
	const t_if_region_2 = t_region();
	let t_if_index_2 = -1;
	t_run_control(t_if_region_2, t_if_anchor_2, (t_before) => {
		const doubled = $state.n * 2;
		if (doubled > 2) {
			const t_old_region = t_run_branch(t_if_region_2, t_if_index_2, 0);
			if (t_old_region === null) return;
			const t_fragment_5 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 5, `<p id="cond">#</p>`);
			const t_root_5 = t_root_el(t_fragment_5);
			const t_p_4 = t_root_5 as HTMLElement;
			const t_text_6 = t_child(t_p_4);
			$run(() => {
				const [, section, id] = $state.path.split("/");
				const doubled = $state.n * 2;
				const big = $state.items.filter((item) => item.id >= $state.n);
				t_text_6.textContent = `big ${t_fmt(doubled)}`;
			});
			t_add_element(t_p_4, t_fragment_0, t_before);
			t_pop_region(t_old_region);
			t_if_index_2 = 0;
		}
		else {
			const t_old_region = t_run_branch(t_if_region_2, t_if_index_2, 1);
			if (t_old_region === null) return;
			t_pop_region(t_old_region);
			t_if_index_2 = 1;
		}
	});

	let t_try_anchor_1 = t_anchor(t_skip(t_if_anchor_2, 2, 1)) as HTMLElement;

	/* @try */
	const t_try_region_1 = t_region();
	t_run_try(t_try_region_1, t_try_anchor_1, (t_before) => {
		const doubled = $state.n * 2;
		const t_fragment_6 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 6, `<p id="try">#</p>`);
		const t_root_6 = t_root_el(t_fragment_6);
		/* @const */
		const inTry = "try " + doubled;
		const t_p_5 = t_root_6 as HTMLElement;
		const t_text_7 = t_child(t_p_5);
		$run(() => {
			const doubled = $state.n * 2;
			const inTry = "try " + doubled;
			t_text_7.textContent = t_fmt(inTry);
		});
		t_add_element(t_p_5, t_fragment_0, t_before);
	},(t_before, err) => {
		const doubled = $state.n * 2;
		const t_fragment_7 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 7, `<p>#</p>`);
		const t_root_7 = t_root_el(t_fragment_7);
		const t_p_6 = t_root_7 as HTMLElement;
		const t_text_8 = t_child(t_p_6);
		$run(() => {
			t_text_8.textContent = t_fmt(err.message);
		});
		t_add_element(t_p_6, t_fragment_0, t_before);
	});

	const t_button_2 = t_skip(t_try_anchor_1, 2, 1) as HTMLButtonElement;
	t_event(t_button_1, "click", () => {
		const doubled = $state.n * 2;
		return ($state.clicked = "clicked " + doubled)
	});
	t_event(t_button_2, "click", () => { $state.n = 2; $state.path = "/x/a1"; });
	$run(() => {
		const [, section, id] = $state.path.split("/");
		const doubled = $state.n * 2;
		const quadrupled = doubled * 2;
		t_text_1.textContent = `${t_fmt(section)}:${t_fmt(id)}`;
		t_text_2.textContent = t_fmt(quadrupled);
	});
	$run(() => {
		t_text_3.textContent = t_fmt($state.clicked);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_button_2, t_root_0);

}

function Child(
	$props: { value: number },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<p id="child">#</p>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_p_1 = t_root_0 as HTMLElement;
	const t_text_1 = t_child(t_p_1);
	$run(() => {
		t_text_1.textContent = `child ${t_fmt($props.value)}`;
	});
	t_add_element(t_p_1, $parent, $anchor);

}
