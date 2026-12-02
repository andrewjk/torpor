import t_add_fragment from "../../../../src/render/addFragment";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function CssStyle(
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

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<h1 class="title torp-1ew8jkr">I am red</h1> <button style="font-size: 160px;" class="torp-1ew8jkr">I am a button</button>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_button_1 = t_skip(t_root_0, 2, 1) as HTMLButtonElement;
	t_add_fragment(t_fragment_0, $parent, $anchor, t_button_1, t_root_0);

}
