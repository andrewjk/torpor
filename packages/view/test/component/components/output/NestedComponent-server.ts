import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function NestedComponent(
	$props: { parentName: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<h1>${t_fmt($props.parentName)}</h1> <![>`;
	const t_props_1 = {
		name: $props.parentName,
	};
	const t_slots_1: Record<string, ServerSlotRender> = {};
	t_slots_1["_"] = async (
		_$slot?: Record<PropertyKey, any>,
		$context?: Record<PropertyKey, any>
	) => {
		let t_body = "";
		t_body += `<![>`;
		const t_props_2 = {
			name: $props.parentName,
		};
		const t_aw_1 = t_await_get();
		const t_comp_1 = await Child(t_props_2, $context);
		t_await_set(t_aw_1);
		t_body += t_comp_1.body;
		t_head += t_comp_1.head;
		t_body += `<!]><!>`;
		return t_body;
	}
	const t_aw_2 = t_await_get();
	const t_comp_2 = await Parent(t_props_1, $context, t_slots_1);
	t_await_set(t_aw_2);
	t_body += t_comp_2.body;
	t_head += t_comp_2.head;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function Parent(
	$props: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<div><p>Parent: ${t_fmt($props.name)}</p> <![>`;
	if ($slots && $slots["_"]) {
		const t_aw_1 = t_await_get();
		const t_slot_1 = await $slots["_"](undefined, $context);
		t_await_set(t_aw_1);
		t_body += t_slot_1;
	}
	t_body += `<!]><!></div>`;

	return { body: t_body, head: t_head };
}

async function Child(
	$props: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<p>Child: ${t_fmt($props.name)}</p>`;

	return { body: t_body, head: t_head };
}
