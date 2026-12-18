import t_class from "../../../../src/ssr/buildClasses";
import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function ConstDroppedRead(
	$props: { view: { state: string; pending?: string } },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	const busy = $props.view.state === "waiting" && !$props.view.pending;
	t_body += `<p ${t_class(busy ? "busy" : "free")}></p> <![>`;
	if ($props.view.pending) {
		t_body += `<!^0><p class="box">${t_fmt($props.view.pending)}</p>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}
