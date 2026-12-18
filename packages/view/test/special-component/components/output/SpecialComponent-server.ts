import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Component(
	$props: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	let components: Record<PropertyKey, any> = {
		BigTitle,
		SmallTitle
	};

	/* User interface */
	t_body += `<![>`;
	components[$props.self];
	t_body += `<![>`;
	const t_props_1 = {
		self: components[$props.self],
	};
	const t_slots_1: Record<string, ServerSlotRender> = {};
	t_slots_1["_"] = async (
		_$slot?: Record<PropertyKey, any>,
		_$context?: Record<PropertyKey, any>
	) => {
		let t_body = "";
		t_body += ` Hello! `;
		return t_body;
	}
	const t_aw_1 = t_await_get();
	const t_comp_1 = await components[$props.self](t_props_1, $context, t_slots_1);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function BigTitle(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<h2><![>`;
	if ($slots && $slots["_"]) {
		const t_aw_1 = t_await_get();
		const t_slot_1 = await $slots["_"](undefined, $context);
		t_await_set(t_aw_1);
		t_body += t_slot_1;
	}
	t_body += `<!]><!></h2>`;

	return { body: t_body, head: t_head };
}

async function SmallTitle(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<h6><![>`;
	if ($slots && $slots["_"]) {
		const t_aw_1 = t_await_get();
		const t_slot_1 = await $slots["_"](undefined, $context);
		t_await_set(t_aw_1);
		t_body += t_slot_1;
	}
	t_body += `<!]><!></h6>`;

	return { body: t_body, head: t_head };
}
