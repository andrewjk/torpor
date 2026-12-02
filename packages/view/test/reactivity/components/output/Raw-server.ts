import $raw from "../../../../src/ssr/$serverRaw";
import $watch from "../../../../src/ssr/$serverWatch";
import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Raw(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	const instance = $raw({ label: "raw label" });
	const $state = $watch({ instance });

	/* User interface */
	t_body += `<p>${t_fmt($state.instance === instance ? "same" : "proxied")}</p> <p>${t_fmt($state.instance.label)}</p>`;

	return { body: t_body, head: t_head };
}
