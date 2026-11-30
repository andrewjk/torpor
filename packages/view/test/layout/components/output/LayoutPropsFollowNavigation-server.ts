import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Layout(
	$props: any,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<main><![>`;
	if ($props.data.bare) {
		t_body += `<!^0><span>no header</span>`;
	}
	else {
		t_body += `<!^1><header>${t_fmt($props.data.title)}</header>`;
	}
	t_body += `<!]><!> <![>`;
	if ($slots && $slots["_"]) {
		t_body += await $slots["_"](undefined, $context);
	}
	t_body += `<!]><!></main>`;

	return { body: t_body, head: t_head };
}
