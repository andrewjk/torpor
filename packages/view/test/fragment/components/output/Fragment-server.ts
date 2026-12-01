import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Fragment(
	$props: { show: boolean; name: string; items: string[] },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<p><![>`;
	if ($props.show) {
		t_body += `<!^0>Hello, ${t_fmt($props.name)}! `;
	}
	else {
		t_body += `<!^1>Goodbye <b>${t_fmt($props.name)}</b>`;
	}
	t_body += `<!]><!></p> <ul><![>`;
	for (let item of $props.items) {
		t_body += `<!^><li>${t_fmt(item)}</li>, `;
	}
	t_body += `<!]><!></ul>Root ${t_fmt($props.name)}`;

	return { body: t_body, head: t_head };
}
