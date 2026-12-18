import t_attr_if from "../../../../src/ssr/buildAttribute";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function ReplaceChild(
	$props: { mode: string; text: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	$props.mode;
	t_body += `<![>`;
	const t_props_1 = {
		text: $props.text,
	};
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Child(t_props_1, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function Child(
	$props: { text: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	// Read while setting up, so inside the @replace's effect
	const initial = $props.text;

	/* User interface */
	t_body += `<input id="child" ${t_attr_if("data-initial", initial)} ${t_attr_if("value", $props.text)}>`;

	return { body: t_body, head: t_head };
}
