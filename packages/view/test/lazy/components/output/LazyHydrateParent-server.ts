import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Deferred(
	$props: any,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<p>before</p> <![>`;
	$props.Child;
	t_body += `<![>`;
	const t_props_1 = {
		self: $props.Child,
		name: "One",
	};
	const t_aw_1 = t_await_get();
	const t_comp_1 = await $props.Child(t_props_1, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;
	t_body += `<!]><!> <![>`;
	$props.Child;
	t_body += `<![>`;
	const t_props_2 = {
		self: $props.Child,
		name: "Two",
	};
	const t_aw_2 = t_await_get();
	const t_comp_2 = await $props.Child(t_props_2, $context);
	t_await_set(t_aw_2);
	t_body += t_comp_2.body;
	t_head += t_comp_2.head;
	t_body += `<!]><!>`;
	t_body += `<!]><!> <p>after</p>`;

	return { body: t_body, head: t_head };
}
