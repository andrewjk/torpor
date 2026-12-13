import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function HeadTitleTemplate(
	$props: { section: string, name?: string, site: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* Head */
	t_head += `<title>Say "hi" \`now\` ${t_fmt(`${$props.section} · ${$props.name ?? ""}`)} | ${t_fmt($props.site)}</title>`;

	return { body: t_body, head: t_head };
}
