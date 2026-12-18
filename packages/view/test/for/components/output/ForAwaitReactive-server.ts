import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import t_await_server from "../../../../src/ssr/runServerAwait";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import { serverFlush as t_server_flush } from "../../../../src/ssr/serverSentinels";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function ForAwaitReactive(
	$props: { ids: number[]; loaded: string },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	return t_server_flush(async () => {
		let t_body = "";
		let t_head = "";

		/* User interface */
		t_body += `<ul><![>`;
		for (let id of $props.ids) {
			t_body += `<!^>`;
			const t_aw_1 = t_await_get();
			const t_await_1 = await t_await_server("0", async () => {
				let t_body = "";
				let t_head = "";
				t_body += `<li class="ok">${t_fmt(id)} ${t_fmt($props.loaded)}</li>`;
				return { body: t_body, head: t_head };
			}, async () => {
				let t_body = "";
				let t_head = "";
				t_body += `<li class="loading">${t_fmt(id)} loading</li>`;
				return { body: t_body, head: t_head };
			}, $context);
			t_await_set(t_aw_1);
			t_body += t_await_1.body;
			t_head += t_await_1.head;
		}
		t_body += `<!]><!></ul> <footer>after</footer>`;

		return { body: t_body, head: t_head };
	});
}
