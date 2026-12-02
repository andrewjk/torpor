import $onmount from "../../../../src/watch/$onmount";
import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function MountThrowsPending(
	$props: { log: string[], shouldThrow: boolean },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	$onmount(() => {
		$props.log.push("mounted " + ($props.shouldThrow ? "thrower" : "good"));
	});

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p>ok</p> <!>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_p_1 = t_root_0 as HTMLElement;
	let t_comp_anchor_1 = t_anchor(t_skip(t_p_1, 2, 1)) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		shouldThrow: $props.shouldThrow,
	});
	$run(() => {
		t_props_1["shouldThrow"] = $props.shouldThrow;
	});
	Child(t_props_1, $context, undefined, t_fragment_0, t_comp_anchor_1);

	// @ts-ignore
	$onmount(() => {
		return (() => { $props.log.push("p " + ($props.shouldThrow ? "thrower" : "good")) })(t_p_1);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Child(
	$props: { shouldThrow: boolean },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	if ($props.shouldThrow) throw new Error("boom");

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<span>child</span>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_span_1 = t_root_0 as HTMLSpanElement;
	t_add_element(t_span_1, $parent, $anchor);

}
