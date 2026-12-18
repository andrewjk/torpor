import $watch from "../../../../src/ssr/$serverWatch";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

async function Inner(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	if (true) {
		t_body += `<!^0><div><![>`;
		if ($slots && $slots["_"]) {
			const t_aw_1 = t_await_get();
			const t_slot_1 = await $slots["_"](undefined, $context);
			t_await_set(t_aw_1);
			t_body += t_slot_1;
		}
		t_body += `<!]><!></div>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function Panel(
	$props: { value: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	if ($context.st.sel === $props.value) {
		t_body += `<!^0><![>`;
		const t_slots_1: Record<string, ServerSlotRender> = {};
		t_slots_1["_"] = async (
			_$slot?: Record<PropertyKey, any>,
			_$context?: Record<PropertyKey, any>
		) => {
			let t_body = "";
			t_body += `Panel ${t_fmt($props.value)}`;
			return t_body;
		}
		const t_aw_1 = t_await_get();
		const t_comp_1 = await Inner({}, $context, t_slots_1);
		t_await_set(t_aw_1);
		t_body += t_comp_1.body;
		t_head += t_comp_1.head;
		t_body += `<!]><!>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

export default async function IfNestedComponentHydration(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	let st = $watch({ sel: "b" });
	$context.st = st;

	/* User interface */
	t_body += `<section><p>list</p> <![>`;
	const t_props_1 = {
		value: "b",
	};
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Panel(t_props_1, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!></section> <button>pick</button>`;

	return { body: t_body, head: t_head };
}
