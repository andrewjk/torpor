import $run from "../../../../src/watch/$run";
import t_add_fragment from "../../../../src/render/addFragment";
import t_class from "../../../../src/render/buildClasses";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ClassString(
	$props: { size: string; color: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p> Concatenated </p> <p> Joined </p>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_p_1 = t_root_0 as HTMLElement;
	const t_p_2 = t_skip(t_p_1, 2, 1) as HTMLElement;
	$run(() => {
		t_p_1.className = t_class("box " + $props.size + " " + $props.color);
	});
	$run(() => {
		t_p_2.className = t_class(["tag", $props.size, $props.color].join(" "));
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_p_2, t_root_0);

}
