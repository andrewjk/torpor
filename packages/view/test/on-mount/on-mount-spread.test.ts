import { fireEvent, getByText, queryAllByText, queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// An `onmount` in a spread runs when the element mounts, its cleanup runs when
// the element is removed, and an explicit `onmount` wins over the spread's
const source = `
export default function OnMountSpread() {
	let $state = $watch({ show: true, log: [] as string[] });
	const attrs = {
		class: "spread",
		onmount: (el: HTMLElement) => {
			$state.log.push("mounted " + el.tagName.toLowerCase());
			return () => $state.log.push("cleaned up");
		},
	};
	@render {
		@if ($state.show) {
			<p {...attrs}>spread</p>
		}
		<span {...attrs} onmount={() => { $state.log.push("explicit") }}>explicit</span>
		<button onclick={() => $state.show = false}>hide</button>
		<ul>
			@for (let entry of $state.log) {
				<li>{entry}</li>
			}
		</ul>
	}
}
`;

test("onmount in a spread -- mounted", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	check(container);
	container.remove();
});

test("onmount in a spread -- hydrated", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	check(container);
	container.remove();
});

function check(container: HTMLElement) {
	expect(getByText(container, "spread")).toHaveClass("spread");
	expect(getByText(container, "spread")).not.toHaveAttribute("onmount");
	// Writing state in a mount callback re-renders, which mustn't run the
	// callbacks again
	expect(queryAllByText(container, "mounted p")).toHaveLength(1);
	expect(queryByText(container, "explicit", { selector: "li" })).not.toBeNull();
	expect(queryByText(container, "mounted span")).toBeNull();

	fireEvent.click(getByText(container, "hide"));
	expect(queryByText(container, "cleaned up")).not.toBeNull();
}
