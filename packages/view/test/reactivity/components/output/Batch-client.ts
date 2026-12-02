import $run from "../../../../src/watch/$run";
import t_add_fragment from "../../../../src/render/addFragment";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function BatchTest(
	$props: { a: number; b: number; c: number },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p>#</p> <p>#</p> <p>#</p> <p>#</p>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_text_1 = t_child(t_root_0);
	const t_text_2 = t_child(t_skip(t_root_0, 2, 1));
	const t_text_3 = t_child(t_skip(t_root_0, 4, 5));
	const t_p_1 = t_skip(t_root_0, 6, 21) as HTMLElement;
	const t_text_4 = t_child(t_p_1);
	$run(() => {
		t_text_1.textContent = `A: ${t_fmt($props.a)}`;
	});
	$run(() => {
		t_text_2.textContent = `B: ${t_fmt($props.b)}`;
	});
	$run(() => {
		t_text_3.textContent = `C: ${t_fmt($props.c)}`;
	});
	$run(() => {
		t_text_4.textContent = `Sum: ${t_fmt($props.a + $props.b + $props.c)}`;
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_p_1, t_root_0);

}
