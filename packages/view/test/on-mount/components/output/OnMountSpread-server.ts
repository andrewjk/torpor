import $watch from "../../../../src/ssr/$serverWatch";
import t_fmt from "../../../../src/ssr/formatText";
import t_spread from "../../../../src/ssr/spreadAttributes";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function OnMountSpread(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	let $state = $watch({ show: true, log: [] as string[] });
	const attrs = {
		class: "spread",
		onmount: (el: HTMLElement) => {
			$state.log.push("mounted " + el.tagName.toLowerCase());
			return () => $state.log.push("cleaned up");
		},
	};

	/* User interface */
	t_body += `<![>`;
	if ($state.show) {
		t_body += `<!^0><p ${t_spread(attrs, [])}>spread</p>`;
	}
	t_body += `<!]><!> <span ${t_spread(attrs, ["onmount"])}>explicit</span> <button>hide</button> <ul><![>`;
	for (let entry of $state.log) {
		t_body += `<!^><li>${t_fmt(entry)}</li>`;
	}
	t_body += `<!]><!></ul>`;

	return { body: t_body, head: t_head };
}
