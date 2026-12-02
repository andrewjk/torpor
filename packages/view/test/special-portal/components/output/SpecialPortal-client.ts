import $onmount from "../../../../src/watch/$onmount";
import $run from "../../../../src/watch/$run";
import $watch from "../../../../src/watch/$watch";
import t_add_element from "../../../../src/render/addElement";
import t_add_fragment from "../../../../src/render/addFragment";
import t_anchor from "../../../../src/render/nodeAnchor";
import t_child from "../../../../src/render/nodeChild";
import t_event from "../../../../src/render/addEvent";
import t_fmt from "../../../../src/render/formatText";
import t_fragment from "../../../../src/render/getFragment";
import t_fragment_el from "../../../../src/render/getElementFragment";
import t_next from "../../../../src/render/nodeNext";
import t_pop_region from "../../../../src/render/popRegion";
import t_portal from "../../../../src/render/portal";
import t_region from "../../../../src/render/newRegion";
import t_root from "../../../../src/render/nodeRoot";
import t_root_el from "../../../../src/render/nodeRootElement";
import t_run_branch from "../../../../src/render/runControlBranch";
import t_run_control from "../../../../src/render/runControl";
import t_skip from "../../../../src/render/nodeSkip";
import type SlotRender from "../../../../src/types/SlotRender";

export default function SpecialPortal(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, SlotRender>,
	$parent?: ParentNode,
	$anchor?: Node | null,
): void {
	$parent = $parent!;
	$anchor = $anchor ?? null;
	$context = Object.assign({}, $context);

	let $state = $watch({ open: true, count: 0, log: [] as string[] });
	$context.theme = "dark";

	/* User interface */
	const t_fragments: DocumentFragment[] = [];
	const t_fragment_els: Element[] = [];

	const t_fragment_0 = t_fragment($parent.ownerDocument!, t_fragments, 0, `<p>before</p> <!> <p>after</p> <button>toggle</button> <p data-testid="log">#</p>`);
	const t_root_0 = t_root(t_fragment_0);
	let t_if_anchor_1 = t_anchor(t_skip(t_root_0, 2, 1)) as HTMLElement;

	/* @if */
	const t_if_region_1 = t_region();
	let t_if_index_1 = -1;
	t_run_control(t_if_region_1, t_if_anchor_1, (t_before) => {
		if ($state.open) {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 0);
			if (t_old_region === null) return;
			const t_fragment_1 = t_fragment($parent.ownerDocument!, t_fragments, 1, `<!>`);
			const t_root_1 = t_root(t_fragment_1);
			let t_comp_anchor_1 = t_anchor(t_root_1) as HTMLElement;

			/* @component */
			let t_props_1 = $watch({
				to: "#portal-target" as const,
			});
			const t_slots_1: Record<string, SlotRender> = {};
			t_slots_1["_"] = (
				_$slot?: Record<PropertyKey, any>,
				$context?: Record<PropertyKey, any>,
				$sparent?: ParentNode,
				$sanchor?: Node | null
			) => {
				$sparent = $sparent!;
				$sanchor = $sanchor ?? null;
				const t_fragment_3 = t_fragment_el($parent.ownerDocument!, t_fragment_els, 3, `<div class="popup">#<button>increment</button></div>`);
				const t_root_3 = t_root_el(t_fragment_3);
				const t_div_1 = t_root_3 as HTMLDivElement;
				const t_text_1 = t_child(t_div_1);
				const t_button_1 = t_next(t_text_1) as HTMLButtonElement;
				// @ts-ignore
				$onmount(() => {
					return ((el) => { $state.log.push("mounted in " + el.parentElement?.id) })(t_div_1);
				});
				t_event(t_button_1, "click", () => $state.count++);
				$run(() => {
					t_text_1.textContent = ` Popup ${t_fmt($state.count)} (${t_fmt($context.theme)}) `;
				});
				t_add_element(t_div_1, $sparent, $sanchor);
			}
			t_portal(t_props_1, $context, t_slots_1, t_fragment_1, t_comp_anchor_1);

			t_add_fragment(t_fragment_1, t_fragment_0, t_before, t_comp_anchor_1, t_root_1);
			t_pop_region(t_old_region);
			t_if_index_1 = 0;
		}
		else {
			const t_old_region = t_run_branch(t_if_region_1, t_if_index_1, 1);
			if (t_old_region === null) return;
			t_pop_region(t_old_region);
			t_if_index_1 = 1;
		}
	});

	const t_button_2 = t_skip(t_if_anchor_1, 4, 5) as HTMLButtonElement;
	const t_p_1 = t_skip(t_button_2, 2, 1) as HTMLElement;
	const t_text_2 = t_child(t_p_1);
	t_event(t_button_2, "click", () => $state.open = !$state.open);
	$run(() => {
		t_text_2.textContent = t_fmt($state.log.join(","));
	});
	t_add_fragment(t_fragment_0, $parent, $anchor, t_p_1, t_root_0);

}
