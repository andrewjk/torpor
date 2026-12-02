import $rest from "../../../../src/watch/$rest";
import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_class from "../../../../src/render/buildClasses";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_spread from "../../../../src/render/spreadAttributes";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Parent(
	$props: { title: string; extra?: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_comp_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @component */
	let t_props_1 = $watch({
		href: "/a" as const,
		tone: "loud" as const,
		title: $props.title,
		"data-extra": $props.extra,
	});
	$run(() => {
		t_props_1["title"] = $props.title;
		t_props_1["data-extra"] = $props.extra;
	});
	Link(t_props_1, $context, undefined, t_fragment_0, t_comp_anchor_1);

	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_1, t_root_0);

}

function Link(
	$props: { href: string; tone: string; [key: string]: any },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	const rest = $rest($props, "tone");

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<a>Go</a>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_a_1 = t_root_0 as HTMLAnchorElement;
	$run(() => {
		t_spread(t_a_1, rest, ["class"], 0);
	});
	$run(() => {
		t_a_1.className = t_class($props.tone);
	});
	t_add_element(t_a_1, $parent, $anchor);

}
