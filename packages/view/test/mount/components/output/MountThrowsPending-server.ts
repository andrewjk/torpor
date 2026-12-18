import $onmount from "../../../../src/ssr/$serverOnmount";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function MountThrowsPending(
	$props: { log: string[], shouldThrow: boolean },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	$onmount(() => {
		$props.log.push("mounted " + ($props.shouldThrow ? "thrower" : "good"));
	});

	/* User interface */
	t_body += `<p>ok</p> <![>`;
	const t_props_1 = {
		shouldThrow: $props.shouldThrow,
	};
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Child(t_props_1, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function Child(
	$props: { shouldThrow: boolean },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	if ($props.shouldThrow) throw new Error("boom");

	/* User interface */
	t_body += `<span>child</span>`;

	return { body: t_body, head: t_head };
}
