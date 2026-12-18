import $watch from "../../../../src/ssr/$serverWatch";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import t_portal from "../../../../src/ssr/serverPortal";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function SpecialPortal(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	let $state = $watch({ open: true, count: 0, log: [] as string[] });
	$context.theme = "dark";

	/* User interface */
	t_body += `<p>before</p> <![>`;
	if ($state.open) {
		t_body += `<!^0><![>`;
		const t_props_1 = {
			to: "#portal-target",
		};
		const t_slots_1: Record<string, ServerSlotRender> = {};
		t_slots_1["_"] = async (
			_$slot?: Record<PropertyKey, any>,
			$context?: Record<PropertyKey, any>
		) => {
			let t_body = "";
			t_body += `<div class="popup"> Popup ${t_fmt($state.count)} (${t_fmt($context.theme)}) <button>increment</button></div>`;
			return t_body;
		}
		const t_aw_1 = t_await_get();
		const t_comp_1 = await t_portal(t_props_1, $context, t_slots_1);
		t_await_set(t_aw_1);
		t_body += t_comp_1.body;
		t_head += t_comp_1.head;
		t_body += `<!]><!>`;
	}
	t_body += `<!]><!> <p>after</p> <button>toggle</button> <p data-testid="log">${t_fmt($state.log.join(","))}</p>`;

	return { body: t_body, head: t_head };
}
