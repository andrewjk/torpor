import $watch from "../../../../src/ssr/$serverWatch";
import type ServerSlotRender from "../../../../src/types/ServerSlotRender";

export default async function SpecialElementSameTag(
	_$props?: Record<PropertyKey, any>,
	_$context?: Record<PropertyKey, any>,
	_$slots?: Record<string, ServerSlotRender>,
): Promise<{ body: string; head: string }> {
	let t_body = "";
	let t_head = "";

	let $state = $watch({ level: 1 });

	/* User interface */
	t_body += `<${$state.level > 5 ? "section" : "div"} data-testid="dynamic"><input></${$state.level > 5 ? "section" : "div"}> <button>up</button> <button>jump</button>`;

	return { body: t_body, head: t_head };
}
