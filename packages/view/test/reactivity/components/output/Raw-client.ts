import $raw from "../../../../src/watch/$raw";
import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_fragment from "../../../../src/render/addFragment";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Raw(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	const instance = $raw({ label: "raw label" });
	const $state = $watch({ instance });

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p>#</p> <p>#</p>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_text_1 = t_child(t_root_0);
	const t_p_1 = t_skip(t_root_0, 2, 1) as HTMLElement;
	const t_text_2 = t_child(t_p_1);
	$run(() => {
		t_text_1.textContent = t_fmt($state.instance === instance ? "same" : "proxied");
	});
	$run(() => {
		t_text_2.textContent = t_fmt($state.instance.label);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_p_1, t_root_0);

}
