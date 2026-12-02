import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// `&{$state.name}` binds the `name` prop, like `&name={$state.name}`, and
// `&{$state.value}` binds an input's value, like `&value={$state.value}`
const source = `
export default function BindShortcut() {
	let $state = $watch({ name: "Alice", value: "Carol" });

	@render {
		<BindText &{$state.name} />
		<p>Hello, {$state.name}</p>
		<input &{$state.value} />
		<span>Hi, {$state.value}</span>
	}
}

function BindText() {
	@render {
		<input &value={$props.name} />
	}
}
`;

test("bind shortcut -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	await check(container);
});

test("bind shortcut -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	await check(container);
});

async function check(container: HTMLElement) {
	const [nameInput, valueInput] = container.getElementsByTagName("input");
	const para = container.getElementsByTagName("p")[0];
	const span = container.getElementsByTagName("span")[0];

	expect(nameInput).toHaveValue("Alice");
	expect(para).toHaveTextContent("Hello, Alice");
	expect(valueInput).toHaveValue("Carol");
	expect(valueInput.getAttributeNames().filter((name) => name.startsWith("&"))).toEqual([]);
	expect(span).toHaveTextContent("Hi, Carol");

	await userEvent.clear(nameInput);
	await userEvent.type(nameInput, "Bob");
	expect(para).toHaveTextContent("Hello, Bob");

	await userEvent.clear(valueInput);
	await userEvent.type(valueInput, "Dave");
	expect(span).toHaveTextContent("Hi, Dave");
}
