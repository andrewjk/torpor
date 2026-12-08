import t_class from "../../../../src/ssr/buildClasses";
import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function TransitionLeave(
	$props: any,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	function fade() { return { keyframes: [{ opacity: 0 }, { opacity: 1 }] }; }
	function out() { return { keyframes: [{ opacity: 1 }, { opacity: 0 }] }; }

	/* User interface */
	t_body += `<ul><![>`;
	for (let n of $props.items) {
		t_body += `<!^><li ${t_class("i" + n)}>${t_fmt(n)}</li>`;
	}
	t_body += `<!]><!></ul> <![>`;
	if ($props.show) {
		t_body += `<!^0><p class="out">out</p> <p class="both">both</p> <![>`;
		if ($props.inner) {
			t_body += `<!^0><p class="inner">inner</p>`;
		}
		t_body += `<!]><!>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}
