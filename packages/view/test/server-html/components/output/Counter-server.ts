import $watch from "../../../../src/ssr/$serverWatch";
import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Counter(
	$props: any,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	let $state = $watch({ count: $props.start });

	/* User interface */
	t_body += `<button>${t_fmt($state.count)}</button> <![>`;
	if ($state.count > $props.start) {
		t_body += `<!^0><span>more</span>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}
