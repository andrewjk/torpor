import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function Parent(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	$context["ParentContext"] = "hi from the parent";

	/* User interface */
	t_body += `<![>`;
	const t_aw_1 = t_await_get();
	const t_comp_1 = await ChildA({}, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!> <![>`;
	const t_aw_2 = t_await_get();
	const t_comp_2 = await ChildB({}, $context);
	t_await_set(t_aw_2);
	t_body += t_comp_2.body;
	t_head += t_comp_2.head;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function ChildA(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	$context["ChildAContext"] = "hi!";

	/* User interface */
	t_body += `<p>Parent: ${t_fmt($context["ParentContext"])}</p> <p>Child a: ${t_fmt($context["ChildAContext"])}</p> <p>Child b: ${t_fmt($context["ChildBContext"] ?? "???")}</p>`;

	return { body: t_body, head: t_head };
}

async function ChildB(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	$context["ChildBContext"] = "hi!";

	/* User interface */
	t_body += `<p>Nothing to see here...</p>`;

	return { body: t_body, head: t_head };
}
