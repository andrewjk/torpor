import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_fragment from "../../../../src/render/addFragment";
import t_dynamic from "../../../../src/render/setDynamicElement";
import t_event from "../../../../src/render/addEvent";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function SpecialElementSameTag(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ level: 1 });

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<el data-testid="dynamic"><input></el> <button>up</button> <button>jump</button>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_element_1 = t_root_0 as HTMLElement;
	const t_button_1 = t_skip(t_element_1, 2, 1) as HTMLButtonElement;
	const t_button_2 = t_skip(t_button_1, 2, 1) as HTMLButtonElement;
	$run(() => {
		t_element_1 = t_dynamic(t_element_1, $state.level > 5 ? "section" : "div");
	});
	t_event(t_button_1, "click", () => $state.level++);
	t_event(t_button_2, "click", () => $state.level = 10);
	t_add_fragment(t_fragment_0, $parent, $anchor, t_button_2, t_root_0);

}
