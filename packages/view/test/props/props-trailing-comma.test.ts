import { queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// Formatters add a trailing comma when the params wrap
const source = `
export default function PropsTrailingComma(
	$props: {
		name: string;
	},
) {
	@render {
		<p>Hello, {$props.name}</p>
	}
}
`;

test("props with a trailing comma -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, { name: "Torpor" });

	check(container);
});

test("props with a trailing comma -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent, { name: "Torpor" });

	check(container);
});

function check(container: HTMLElement) {
	expect(queryByText(container, "Hello, Torpor")).not.toBeNull();
}
