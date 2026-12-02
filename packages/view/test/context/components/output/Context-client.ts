import $run from "../../../../src/watch/$run";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Parent(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;
	$context = Object.assign({}, $context);

	$context["ParentContext"] = "hi from the parent";

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<!> <!>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_comp_anchor_1 = t_anchor(t_root_0) as HTMLElement;

	/* @component */
	ChildA({}, $context, undefined, t_fragment_0, t_comp_anchor_1);

	let t_comp_anchor_2 = t_anchor(t_skip(t_comp_anchor_1, 2, 1)) as HTMLElement;

	/* @component */
	ChildB({}, $context, undefined, t_fragment_0, t_comp_anchor_2);

	t_add_fragment(t_fragment_0, $parent, $anchor, t_comp_anchor_2, t_root_0);

}

function ChildA(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;
	$context = Object.assign({}, $context);

	$context["ChildAContext"] = "hi!";

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p>#</p> <p>#</p> <p>#</p>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_text_1 = t_child(t_root_0);
	const t_text_2 = t_child(t_skip(t_root_0, 2, 1));
	const t_p_1 = t_skip(t_root_0, 4, 5) as HTMLElement;
	const t_text_3 = t_child(t_p_1);
	$run(() => {
		t_text_1.textContent = `Parent: ${t_fmt($context["ParentContext"])}`;
	});
	$run(() => {
		t_text_2.textContent = `Child a: ${t_fmt($context["ChildAContext"])}`;
	});
	$run(() => {
		t_text_3.textContent = `Child b: ${t_fmt($context["ChildBContext"] ?? "???")}`;
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_p_1, t_root_0);

}

function ChildB(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;
	$context = Object.assign({}, $context);

	$context["ChildBContext"] = "hi!";

	/* User interface */
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 0, `<p>Nothing to see here...</p>`);
	const t_root_0 = t_root_el(t_fragment_0);
	const t_p_1 = t_root_0 as HTMLElement;
	t_add_element(t_p_1, $parent, $anchor);

}
