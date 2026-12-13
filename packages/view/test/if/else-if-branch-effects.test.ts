import { expect, test } from "vite-plus/test";
import $run from "../../src/watch/$run";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// A branch whose content can only be read while its condition holds: the
// list reads `$props.project.items`, which throws once `project` is gone
const source = `
export default function ElseIfBranchEffects($props: { creating: boolean, project?: { items: string[] } }) {
	@render {
		@if ($props.creating) {
			<p>new</p>
		} else if ($props.project) {
			@for (let item of $props.project!.items) {
				<p>{item}</p>
			}
			<span>{$props.project!.items.length} items</span>
		}
	}
}
`;

async function setup() {
	const $state = $watch<{ creating: boolean; project?: { items: string[] } }>({
		creating: false,
		project: { items: ["a", "b"] },
	});
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, $state);
	expect(container.textContent).toBe("ab 2 items");
	return { $state, container };
}

test("a branch's effects don't run after its condition goes false", async () => {
	const { $state, container } = await setup();
	$state.project = undefined;
	expect(container.textContent).toBe("");
});

test("they don't when the condition changes inside another effect either", async () => {
	const { $state, container } = await setup();
	// Like a router that updates its state from an effect: the writes happen
	// during a flush, so the effects they queue arrive mid-flush
	const $route = $watch({ path: "/projects/1" });
	$run(() => {
		if ($route.path === "/projects/new") {
			$state.project = undefined;
			$state.creating = true;
		}
	});
	$route.path = "/projects/new";
	expect(container.textContent).toBe("new");
});
