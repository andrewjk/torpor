import $id from "../../../../src/render/$id";
import $run from "../../../../src/watch/$run";
import t_add_fragment from "../../../../src/render/addFragment";
import t_attribute from "../../../../src/render/setAttribute";
import t_child from "../../../../src/render/nodeChild";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_next from "../../../../src/render/nodeNext";
import t_root from "../../../../src/render/nodeRoot";
import type SlotRender from "../../../../src/types/SlotRender";

export default function Leaf(
	$props: { name: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	const id = $id();

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `Name: <span>#</span>`);
	const t_root_0 = t_root(t_fragment_0, true);
	const t_span_1 = t_next(t_root_0) as HTMLSpanElement;
	const t_text_1 = t_child(t_span_1);
	$run(() => {
		t_attribute(t_span_1, "id", id);
	});
	$run(() => {
		t_text_1.textContent = t_fmt($props.name);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_span_1, t_root_0);

}
