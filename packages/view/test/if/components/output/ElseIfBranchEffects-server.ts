import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function ElseIfBranchEffects(
	$props: { creating: boolean, project?: { items: string[] } },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<![>`;
	if ($props.creating) {
		t_body += `<!^0><p>new</p>`;
	}
	else if ($props.project) {
		t_body += `<!^1><![>`;
		for (let item of $props.project!.items) {
			t_body += `<!^><p>${t_fmt(item)}</p>`;
		}
		t_body += `<!]><!> <span>${t_fmt($props.project!.items.length)} items</span>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}
