import { fireEvent, getByText, queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// A component's region starts at the nested block's marker when hydrating,
// which is removed as that block hydrates
const source = `
function Inner() {
	@render {
		@if (true) {
			<div><slot /></div>
		}
	}
}

function Panel($props: { value: string }) {
	@render {
		@if ($context.st.sel === $props.value) {
			<Inner>Panel {$props.value}</Inner>
		}
	}
}

export default function IfNestedComponentHydration() {
	let st = $watch({ sel: "b" });
	$context.st = st;
	@render {
		<section>
			<p>list</p>
			<Panel value="b" />
		</section>
		<button onclick={() => st.sel = "a"}>pick</button>
	}
}
`;

test("if with a nested component turned false -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, {});
	check(container);
});

test("if with a nested component turned false -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent, {});
	check(container);
});

function check(container: HTMLElement) {
	expect(queryByText(container, "Panel b")).not.toBeNull();
	fireEvent.click(getByText(container, "pick"));
	// Clearing the branch must not walk past it into the sibling before it
	expect(queryByText(container, "list")).not.toBeNull();
	expect(queryByText(container, "Panel b")).toBeNull();
}
