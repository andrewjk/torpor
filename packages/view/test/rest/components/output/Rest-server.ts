import $rest from "../../../../src/watch/$rest";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_class from "../../../../src/ssr/buildClasses";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import t_spread from "../../../../src/ssr/spreadAttributes";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Parent(
	$props: { title: string; extra?: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	const t_props_1 = {
		href: "/a",
		tone: "loud",
		title: $props.title,
		"data-extra": $props.extra,
	};
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Link(t_props_1, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function Link(
	$props: { href: string; tone: string; [key: string]: any },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	const rest = $rest($props, "tone");

	/* User interface */
	t_body += `<a ${t_spread(rest, ["class"])} ${t_class($props.tone)}>Go</a>`;

	return { body: t_body, head: t_head };
}
