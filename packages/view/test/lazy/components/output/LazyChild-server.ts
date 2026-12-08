import $onmount from "../../../../src/ssr/$serverOnmount";
import $watch from "../../../../src/ssr/$serverWatch";
import t_fmt from "../../../../src/ssr/formatText";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function LazyChild(
	$props: { name: string },
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	let $state = $watch({ count: 0 });
	$onmount(() => {
		(globalThis as any).mounted.push($props.name);
	});

	/* User interface */
	t_body += `<button>${t_fmt($props.name)} ${t_fmt($state.count)}</button> <![>`;
	if ($state.count > 0) {
		t_body += `<!^0><span>clicked</span>`;
	}
	t_body += `<!]><!>`;

	return { body: t_body, head: t_head };
}
