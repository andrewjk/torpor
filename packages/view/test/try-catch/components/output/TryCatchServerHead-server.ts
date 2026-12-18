import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

async function Styled2(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<span class="torp-8ewh1m">styled</span>`;

	/* Style */
	t_head += "<style id='8ewh1m'>span.torp-8ewh1m { color: blue; } </style>";

	return { body: t_body, head: t_head };
}

export default async function ErrorHeadDiscard(
	$props: { danger: boolean },
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	function boom() {
		if ($props.danger) throw new Error("boom");
		return true;
	}

	/* User interface */
	const t_try_body = t_body;
	const t_try_head = t_head;
	try {
		t_body += `<![>`;
		const t_aw_1 = t_await_get();
		const t_comp_1 = await Styled2({}, $context);
		t_await_set(t_aw_1);
		t_body += t_comp_1.body;
		t_head += t_comp_1.head;
		t_body += `<!]><!> <![>`;
		if (boom()) {
			t_body += `<!^0><p>All good</p>`;
		}
		t_body += `<!]><!>`;

	} catch (err) {
		t_body = t_try_body;
		t_head = t_try_head;
		/* User interface error */
		t_body += `<p class="error">Oops: ${t_fmt(err.message)}</p>`;
	}

	return { body: t_body, head: t_head };
}
