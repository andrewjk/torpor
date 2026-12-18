import $run from "../../../../src/ssr/$serverRun";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function CleanupIfInsideFor(
	$props: { show: boolean; items: string[] },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<ul><![>`;
	for (let item of $props.items) {
		t_body += `<!^><![>`;
		if ($props.show) {
			t_body += `<!^0><![>`;
			const t_aw_1 = t_await_get();
			const t_comp_1 = await CleanupTracker({}, $context);
			t_await_set(t_aw_1);
			t_body += t_comp_1.body;
			t_head += t_comp_1.head;
			t_body += `<!]><!>`;
		}
		t_body += `<!]><!>`;
	}
	t_body += `<!]><!></ul>`;

	return { body: t_body, head: t_head };
}

async function CleanupTracker(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	$run(() => {
		window.__cleanupLog.push("effect");
		return () => {
			window.__cleanupLog.push("cleanup");
		};
	});

	/* User interface */
	t_body += `<p>Tracked</p>`;

	return { body: t_body, head: t_head };
}
