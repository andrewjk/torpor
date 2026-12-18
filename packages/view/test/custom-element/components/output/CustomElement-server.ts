import $run from "../../../../src/ssr/$serverRun";
import $watch from "../../../../src/ssr/$serverWatch";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function CustomElement(
	$props: {
		label?: string;
		maxCount?: number;
		open?: boolean;
		item?: { name: string };
		onincrement?: (count: number) => void;
		log?: string[];
	},
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	let $state = $watch({ count: 0 });
	$run(() => {
		return () => $props.log?.push("cleanup");
	});

	/* User interface */
	t_body += `<div class="header"><![>`;
	if ($slots && $slots["header"]) {
		const t_aw_1 = t_await_get();
		const t_slot_1 = await $slots["header"](undefined, $context);
		t_await_set(t_aw_1);
		t_body += t_slot_1;
	} else {
		t_body += `No header`;
	}
	t_body += `<!]><!></div> <p class="label">${t_fmt($props.label)}</p> <p class="max">${t_fmt(typeof $props.maxCount)}:${t_fmt($props.maxCount)}</p> <p class="open">${t_fmt($props.open ? "open" : "closed")}</p> <p class="item">${t_fmt($props.item?.name)}</p> <button>+1</button> <div class="body"><![>`;
	if ($slots && $slots["_"]) {
		const t_aw_2 = t_await_get();
		const t_slot_2 = await $slots["_"](undefined, $context);
		t_await_set(t_aw_2);
		t_body += t_slot_2;
	} else {
		t_body += `No body`;
	}
	t_body += `<!]><!></div>`;

	return { body: t_body, head: t_head };
}
