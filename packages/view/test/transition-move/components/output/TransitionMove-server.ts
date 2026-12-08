import t_class from "../../../../src/ssr/buildClasses";
import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function TransitionMove(
	$props: any,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<ul><![>`;
	for (let n of $props.items) {
		t_body += `<!^><li ${t_class("i" + n)}> ${t_fmt(n)} <![>`;
		if ($props.show) {
			t_body += `<!^0><b ${t_class("b" + n)}>${t_fmt(n)}</b>`;
		}
		t_body += `<!]><!></li>`;
	}
	t_body += `<!]><!></ul> <p class="plain">Not in a list</p>`;

	return { body: t_body, head: t_head };
}
