import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

interface Props {
	mode: string;
	items: { id: number; text: string }[];
}

interface ChildProps {
	mode: string;
	text: string;
}

const source = `
export default function ReplaceInFor($props: {
	mode: string;
	items: { id: number; text: string }[];
}) {
	@render {
		@for (let item of $props.items) {
			@key = item.id
			@replace ($props.mode) {
				<input id={"item-" + item.id} value={item.text} />
			}
		}
	}
}
`;

test("replace in keyed for -- mounted", async () => {
	let $state = $watch({ mode: "a", items: [{ id: 1, text: "one" }] });

	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, $state);

	check(container, $state);
});

test("replace in keyed for -- hydrated", async () => {
	let $state = $watch({ mode: "a", items: [{ id: 1, text: "one" }] });

	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent, $state);

	check(container, $state);
});

function check(container: HTMLElement, state: Props) {
	const input = container.querySelector<HTMLInputElement>("#item-1")!;
	expect(input).toHaveValue("one");

	// New data for the same key updates the row without re-rendering the
	// @replace, whose statement doesn't read the loop variable
	state.items = [{ id: 1, text: "uno" }];
	expect(container.querySelector("#item-1")).toBe(input);
	expect(input).toHaveValue("uno");

	// Changing the statement still re-renders
	state.mode = "b";
	const replaced = container.querySelector<HTMLInputElement>("#item-1")!;
	expect(replaced).not.toBe(input);
	expect(replaced).toHaveValue("uno");
}

const childSource = `
export default function ReplaceChild($props: { mode: string; text: string }) {
	@render {
		@replace ($props.mode) {
			<Child text={$props.text} />
		}
	}
}

function Child($props: { text: string }) {
	// Read while setting up, so inside the @replace's effect
	const initial = $props.text;

	@render {
		<input id="child" data-initial={initial} value={$props.text} />
	}
}
`;

test("replace with a component that reads props in setup -- mounted", async () => {
	let $state = $watch({ mode: "a", text: "one" });

	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, childSource, "client");
	mountComponent(container, component, $state);

	checkChild(container, $state);
});

test("replace with a component that reads props in setup -- hydrated", async () => {
	let $state = $watch({ mode: "a", text: "one" });

	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, childSource, "client");
	const serverComponent = await importComponent(import.meta.filename, childSource, "server");
	await hydrateComponent(container, clientComponent, serverComponent, $state);

	checkChild(container, $state);
});

function checkChild(container: HTMLElement, state: ChildProps) {
	const input = container.querySelector<HTMLInputElement>("#child")!;
	expect(input).toHaveValue("one");

	// A prop the child read while setting up doesn't re-render the @replace
	state.text = "uno";
	expect(container.querySelector("#child")).toBe(input);
	expect(input).toHaveValue("uno");

	// Changing the statement still re-renders
	state.mode = "b";
	const replaced = container.querySelector<HTMLInputElement>("#child")!;
	expect(replaced).not.toBe(input);
	expect(replaced).toHaveAttribute("data-initial", "uno");
}
