import $run from "../../../../src/watch/$run";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_pop_region from "../../../../src/render/popRegion";
import t_region from "../../../../src/render/newRegion";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_branch from "../../../../src/render/runControlBranch";
import t_run_control from "../../../../src/render/runControl";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Replace(
	$props: { name: string},
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let counter = 0;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_replace_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @replace */
	const t_replace_region_1 = t_region();
	let t_replace_key_1: unknown;
	let t_replace_index_1 = -1;
	t_run_control(t_replace_region_1, t_replace_anchor_1, (t_before) => {
		const t_replace_value = ($props.name);
		const t_replace_old_index = t_replace_index_1;
		if (t_replace_old_index === -1 || !Object.is(t_replace_value, t_replace_key_1)) {
			t_replace_key_1 = t_replace_value;
			t_replace_index_1 = t_replace_old_index === 0 ? 1 : 0;
		}
		const t_old_region = t_run_branch(t_replace_region_1, t_replace_old_index, t_replace_index_1);
		if (t_old_region === null) return;
		const t_fragment_1 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 1, `<p>#</p>`);
		const t_root_1 = t_root_el(t_fragment_1);
		const t_p_1 = t_root_1 as HTMLElement;
		const t_text_1 = t_child(t_p_1);
		$run(() => {
			t_text_1.textContent = `The replace count is ${t_fmt(counter++)}.`;
		});
		t_add_element(t_p_1, t_fragment_0, t_before);
		t_pop_region(t_old_region);
	});

	t_add_fragment(t_fragment_0, $parent, $anchor, t_replace_anchor_1, t_root_0);

}
