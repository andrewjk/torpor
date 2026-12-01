import $id from "../../../../src/ssr/$serverId";
import t_attr_if from "../../../../src/ssr/buildAttribute";
import t_fmt from "../../../../src/ssr/formatText";
import { idsBegin as t_ids_begin } from "../../../../src/ssr/$serverId";
import { idsEnd as t_ids_end } from "../../../../src/ssr/$serverId";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Leaf(
	$props: { name: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";
	t_ids_begin($context);

	const id = $id();
	t_body += t_ids_end();

	/* User interface */
	t_body += `Name: <span ${t_attr_if("id", id)}>${t_fmt($props.name)}</span>`;

	return { body: t_body, head: t_head };
}
