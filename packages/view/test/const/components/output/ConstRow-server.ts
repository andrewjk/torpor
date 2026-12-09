import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function ConstRow(
	$props: { rows: { id: number; name: string }[] },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	for (let row of $props.rows) {
		t_body += `<!^>`;
		const label = row.name.toUpperCase();
		t_body += `<p>${t_fmt(label)}</p>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}
