import $run from "../../../../src/watch/$run";
import t_add_element from "../../../../src/render/addElement";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_spread from "../../../../src/render/spreadAttributes";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Call(
	$props: { attrs: (kind: string, size: number) => Record<string, any> },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<p>Text</p>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_p_1 = t_root_0 as HTMLElement;
	$run(() => {
		t_spread(t_p_1, $props.attrs("note", 2), [], 0);
	});
	t_add_element(t_p_1, $parent, $anchor);

}
