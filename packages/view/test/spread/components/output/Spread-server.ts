import t_spread from "../../../../src/ssr/spreadAttributes";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Call(
	$props: { attrs: (kind: string, size: number) => Record<string, any> },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<p ${t_spread($props.attrs("note", 2), [])}>Text</p>`;

	return { body: t_body, head: t_head };
}
