import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function MultipleChildren(
	$props: { text: string },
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
		t_body += `<h1>Title</h1> <p>Body text</p> <footer>Footer</footer>`;
		return t_body;
	}
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Card({}, $context, t_slots_1);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!> <p>${t_fmt($props.text)}</p>`;

	return { body: t_body, head: t_head };
}

async function Card(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<div class="card"><![>`;
	if ($slots && $slots["_"]) {
		const t_aw_1 = t_await_get();
		const t_slot_1 = await $slots["_"](undefined, $context);
		t_await_set(t_aw_1);
		t_body += t_slot_1;
	}
	t_body += `<!]><!></div>`;

	return { body: t_body, head: t_head };
}
