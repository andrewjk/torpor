import $run from "../../../../src/watch/$run";
import t_add_fragment from "../../../../src/render/addFragment";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function ConstExpression(
	_$props?: Record<PropertyKey, any>,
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
	/* @const */
	const x = 2 + 3;
	/* @const */
	const greeting = "Hello, " + "World";
	/* @const */
	const isEven = 4 % 2 === 0;
	/* @const */
	const obj = { a: 1, b: 2 };
	const t_text_1 = t_child(t_root_0);
	const t_text_2 = t_child(t_skip(t_root_0, 2, 1));
	const t_text_3 = t_child(t_skip(t_root_0, 4, 5));
	const t_p_1 = t_skip(t_root_0, 6, 21) as HTMLElement;
	const t_text_4 = t_child(t_p_1);
	$run(() => {
		t_text_1.textContent = `x = ${t_fmt(x)}`;
		t_text_2.textContent = `greeting = ${t_fmt(greeting)}`;
		t_text_3.textContent = `isEven = ${t_fmt(isEven)}`;
		t_text_4.textContent = `obj = ${t_fmt(obj.a + obj.b)}`;
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_p_1, t_root_0);

}
