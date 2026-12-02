import { queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// `$slots={$slots}` passes a component's slots on to a child, and fills
// written inside the child's tag win over forwarded ones
const source = `
export default function ForwardSlots() {
	@render {
		<Wrapper>
			<p>default content</p>
			<fill name="title"><h2>outer title</h2></fill>
			<fill name="footer"><p>outer footer</p></fill>
		</Wrapper>
	}
}

function Wrapper() {
	@render {
		<Inner $slots={$slots}>
			<fill name="footer"><p>wrapper footer</p></fill>
		</Inner>
	}
}

function Inner() {
	@render {
		<section>
			<slot name="title" />
			<slot />
			<slot name="footer" />
		</section>
	}
}
`;

test("forward slots -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	check(container);
});

test("forward slots -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	check(container);
});

function check(container: HTMLElement) {
	expect(queryByText(container, "outer title")).not.toBeNull();
	expect(queryByText(container, "default content")).not.toBeNull();
	expect(queryByText(container, "wrapper footer")).not.toBeNull();
	expect(queryByText(container, "outer footer")).toBeNull();
}
