import $watch from "../../../../src/ssr/$serverWatch";
import t_attr from "../../../../src/render/formatAttributeText";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function BindShortcut(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	let $state = $watch({ name: "Alice", value: "Carol" });

	/* User interface */
	t_body += `<![>`;
	const t_props_1 = {
		name: $state.name,
	};
	const t_aw_1 = t_await_get();
	const t_comp_1 = await BindText(t_props_1, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!> <p>Hello, ${t_fmt($state.name)}</p> <input value="${t_attr($state.value) || ""}"> <span>Hi, ${t_fmt($state.value)}</span>`;

	return { body: t_body, head: t_head };
}

async function BindText(
	$props: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<input value="${t_attr($props.name) || ""}">`;

	return { body: t_body, head: t_head };
}
