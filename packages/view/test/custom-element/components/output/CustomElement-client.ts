import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_event from "../../../../src/render/addEvent";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_root from "../../../../src/render/nodeRoot";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function CustomElement(
	$props: {
		label?: string;
		maxCount?: number;
		open?: boolean;
		item?: { name: string };
		onincrement?: (count: number) => void;
		log?: string[];
	},
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;

	let $state = $watch({ count: 0 });
	$run(() => {
		return () => $props.log?.push("cleanup");
	});

	/* User interface */
	const t_fragments: DocumentFragment[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<div class="header"><!></div> <p class="label">#</p> <p class="max">#</p> <p class="open">#</p> <p class="item">#</p> <button>+1</button> <div class="body"><!></div>`);
	const t_root_0 = t_root(t_fragment_0);
	const t_slot_parent_1 = t_root_0 as HTMLElement;
	let t_slot_anchor_1 = t_anchor(t_child(t_slot_parent_1)) as HTMLElement;
	if ($slots && $slots["header"]) {
		$slots["header"](undefined, $context, t_slot_parent_1, t_slot_anchor_1)
	} else {
		const t_fragment_1 = t_fragment($parent.ownerDocument!, t_fragments, 1, `No header`);
		const t_root_1 = t_root(t_fragment_1, true);
		const t_text_1 = t_root_1;
		t_add_fragment(t_fragment_1, t_slot_parent_1, t_slot_anchor_1, t_text_1, t_root_1);
	}
	const t_text_2 = t_child(t_skip(t_slot_parent_1, 2, 1));
	const t_text_3 = t_child(t_skip(t_slot_parent_1, 4, 5));
	const t_text_4 = t_child(t_skip(t_slot_parent_1, 6, 21));
	const t_text_5 = t_child(t_skip(t_slot_parent_1, 8, 85));
	const t_button_1 = t_skip(t_slot_parent_1, 10, 341) as HTMLButtonElement;
	const t_div_1 = t_skip(t_button_1, 2, 1) as HTMLDivElement;
	let t_slot_anchor_2 = t_anchor(t_child(t_div_1)) as HTMLElement;
	if ($slots && $slots["_"]) {
		$slots["_"](undefined, $context, t_div_1, t_slot_anchor_2)
	} else {
		const t_fragment_2 = t_fragment($parent.ownerDocument!, t_fragments, 2, `No body`);
		const t_root_2 = t_root(t_fragment_2, true);
		const t_text_6 = t_root_2;
		t_add_fragment(t_fragment_2, t_div_1, t_slot_anchor_2, t_text_6, t_root_2);
	}
	t_event(t_button_1, "click", () => $props.onincrement?.(++$state.count));
	$run(() => {
		t_text_2.textContent = t_fmt($props.label);
	});
	$run(() => {
		t_text_3.textContent = `${t_fmt(typeof $props.maxCount)}:${t_fmt($props.maxCount)}`;
	});
	$run(() => {
		t_text_4.textContent = t_fmt($props.open ? "open" : "closed");
	});
	$run(() => {
		t_text_5.textContent = t_fmt($props.item?.name);
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_div_1, t_root_0);

}
