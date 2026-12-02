import { fireEvent, getByText, queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, expect, test } from "vite-plus/test";
import unmount from "../../src/render/unmount";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

let target: HTMLElement;

beforeEach(() => {
	target = document.createElement("div");
	target.id = "portal-target";
	document.body.appendChild(target);
});

afterEach(() => {
	target.remove();
});

// A component whose only content is a portal, inside an `@if`: its region has
// nothing in place, and clearing it mustn't touch the siblings around it
const onlySource = `
export default function PortalOnly() {
	let $state = $watch({ open: true });
	@render {
		<p>first</p>
		@if ($state.open) {
			<Popup />
		}
		<p>last</p>
		<button onclick={() => $state.open = !$state.open}>toggle</button>
	}
}

function Popup() {
	@render {
		<@portal to="#portal-target">
			<span>only portal</span>
		</@portal>
	}
}
`;

test("portal as a component's only content", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const component = await importComponent(import.meta.filename, onlySource, "client");
	mountComponent(container, component);

	expect(getByText(target, "only portal")).toBeInTheDocument();
	fireEvent.click(getByText(container, "toggle"));
	expect(queryByText(target, "only portal")).toBeNull();
	expect(getByText(container, "first")).toBeInTheDocument();
	expect(getByText(container, "last")).toBeInTheDocument();
	fireEvent.click(getByText(container, "toggle"));
	expect(getByText(target, "only portal")).toBeInTheDocument();

	// Unmounting removes it too
	unmount(container);
	expect(queryByText(target, "only portal")).toBeNull();
	container.remove();
});
