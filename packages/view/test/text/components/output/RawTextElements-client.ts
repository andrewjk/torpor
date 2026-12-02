import t_add_fragment from "../../../../src/render/addFragment";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function RawTextElements(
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

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<script>const a = { b: 1 };\nconst s = \x60\x24{a.b}\x60;\nconst p = "C:\\\\temp";</script> <style>@media (min-width: 1px) {\n\x20\x20p {\n\x20\x20\x20\x20color: red;\n\x20\x20}\n}</style>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_style_1 = t_skip(t_root_0, 2, 1) as HTMLElement;
	t_add_fragment(t_fragment_0, $parent, $anchor, t_style_1, t_root_0);

}
