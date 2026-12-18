import $watch from "../../../../src/ssr/$serverWatch";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function ConstReactive(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	let t_body = "";
	let t_head = "";

	let $state = $watch({
		n: 1,
		show: true,
		path: "/w/b2",
		items: [{ id: 1, name: "a" }, { id: 2, name: "b" }],
		clicked: "",
	});

	/* User interface */
	const [, section, id] = $state.path.split("/");
	const doubled = $state.n * 2;
	const quadrupled = doubled * 2;
	const big = $state.items.filter((item) => item.id >= $state.n);
	t_body += `<p id="split">${t_fmt(section)}:${t_fmt(id)}</p> <p id="chain">${t_fmt(quadrupled)}</p> <![>`;
	const t_props_1 = {
		value: doubled,
	};
	const t_aw_1 = t_await_get();
	const t_comp_1 = await Child(t_props_1, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!> <button id="read">read</button> <p id="clicked">${t_fmt($state.clicked)}</p> <![>`;
	if ($state.show) {
		t_body += `<!^0>`;
		const tripled = $state.n * 3;
		t_body += `<p id="in-if">${t_fmt(tripled)}</p>`;
	}
	t_body += `<!]><!> <![>`;
	switch (doubled) {
		case 2: {
			t_body += `<!^0><p id="switch">two</p>`;
			break;
		}
		default: {
			t_body += `<!^1><p id="switch">other</p>`;
			break;
		}
	}
	t_body += `<!]><!> <ul><![>`;
	for (let item of big) {
		t_body += `<!^>`;
		const label = item.name.toUpperCase() + doubled;
		t_body += `<li>${t_fmt(label)}</li>`;
	}
	t_body += `<!]><!></ul> <![>`;
	if (doubled > 2) {
		t_body += `<!^0><p id="cond">big ${t_fmt(doubled)}</p>`;
	}
	t_body += `<!]><!> <![>`;
	const t_try_body = t_body;
	const t_try_head = t_head;
	try {
		const inTry = "try " + doubled;
		t_body += `<p id="try">${t_fmt(inTry)}</p>`;
	} catch (err) {
		t_body = t_try_body;
		t_head = t_try_head;
		t_body += `<p>${t_fmt(err.message)}</p>`;
	}
	t_body += `<!]><!> <button id="go">go</button>`;

	return { body: t_body, head: t_head };
}

async function Child(
	$props: { value: number },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	/* User interface */
	t_body += `<p id="child">child ${t_fmt($props.value)}</p>`;

	return { body: t_body, head: t_head };
}
