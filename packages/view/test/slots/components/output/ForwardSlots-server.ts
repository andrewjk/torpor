import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function ForwardSlots(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	const t_slots_1: Record<string, ServerSlotRender> = {};
	t_slots_1["_"] = async (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>
	) => {
		let t_body = "";
		t_body += `<p>default content</p>`;
		return t_body;
	}
	t_slots_1["title"] = async (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>
	) => {
		let t_body = "";
		t_body += `<h2>outer title</h2>`;
		return t_body;
	}
	t_slots_1["footer"] = async (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>
	) => {
		let t_body = "";
		t_body += `<p>outer footer</p>`;
		return t_body;
	}
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Wrapper({}, $context, t_slots_1);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function Wrapper(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	const t_slots_1: Record<string, ServerSlotRender> = { ...($slots) };
	t_slots_1["footer"] = async (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>
	) => {
		let t_body = "";
		t_body += `<p>wrapper footer</p>`;
		return t_body;
	}
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Inner({}, $context, t_slots_1);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function Inner(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<section><![>`;
	if ($slots && $slots["title"]) {
		const t_aw_1 = t_await_get();
		const t_slot_1 = await $slots["title"](undefined, $context);
		t_await_set(t_aw_1);
		t_body += t_slot_1;
	}
	t_body += `<!]><!> <![>`;
	if ($slots && $slots["_"]) {
		const t_aw_2 = t_await_get();
		const t_slot_2 = await $slots["_"](undefined, $context);
		t_await_set(t_aw_2);
		t_body += t_slot_2;
	}
	t_body += `<!]><!> <![>`;
	if ($slots && $slots["footer"]) {
		const t_aw_3 = t_await_get();
		const t_slot_3 = await $slots["footer"](undefined, $context);
		t_await_set(t_aw_3);
		t_body += t_slot_3;
	}
	t_body += `<!]><!></section>`;

	return { body: t_body, head: t_head };
}
