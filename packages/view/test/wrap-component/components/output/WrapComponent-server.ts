import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Greeting(
	$props: { greeting: string; name: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<p>${t_fmt($props.greeting)}, ${t_fmt($props.name)}</p>`;

	return { body: t_body, head: t_head };
}
