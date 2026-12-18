import $watch from "../../../../src/ssr/$serverWatch";
import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";
import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";
import t_fmt from "../../../../src/ssr/formatText";
import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function UserProfileContextApp(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = t_render_context($context);
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	const $user = $watch({
		id: 1,
		username: "unicorn42",
		email: "unicorn42@example.com",
	});

	// TODO: I think we're supposed to unwrap this and pass in an update function?
	$context.user = $user;

	/* User interface */
	t_body += `<h1>Welcome back, ${t_fmt($user.username)}</h1> <![>`;
	const t_aw_1 = t_await_get();
	const t_comp_1 = await UserProfileContext({}, $context);
	t_await_set(t_aw_1);
	t_body += t_comp_1.body;
	t_head += t_comp_1.head;
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}

async function UserProfileContext(
	_$props?: Record<PropertyKey, any>,
	$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	$context = Object.assign({}, $context);
	let t_body = "";
	let t_head = "";

	$context.user = $watch($context.user);

	/* User interface */
	t_body += `<h2>My Profile</h2> <p>Username: ${t_fmt($context.user.username)}</p> <p>Email: ${t_fmt($context.user.email)}</p> <button> Update username to Jane </button>`;

	return { body: t_body, head: t_head };
}
