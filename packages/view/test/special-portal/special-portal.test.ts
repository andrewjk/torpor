import { fireEvent, getByText, queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";
import unmount from "../../src/render/unmount";

// `<@portal>` renders its content into another element, keeps it reactive and
// in the component's context, and removes it when its region is cleared
const source = `
export default function SpecialPortal() {
	let $state = $watch({ open: true, count: 0, log: [] as string[] });
	$context.theme = "dark";
	@render {
		<p>before</p>
		@if ($state.open) {
			<@portal to="#portal-target">
				<div class="popup" onmount={(el) => { $state.log.push("mounted in " + el.parentElement?.id) }}>
					Popup {$state.count} ({$context.theme})
					<button onclick={() => $state.count++}>increment</button>
				</div>
			</@portal>
		}
		<p>after</p>
		<button onclick={() => $state.open = !$state.open}>toggle</button>
		<p data-testid="log">{$state.log.join(",")}</p>
	}
}
`;

let target: HTMLElement;

beforeEach(() => {
	target = document.createElement("div");
	target.id = "portal-target";
	document.body.appendChild(target);
});

afterEach(() => {
	target.remove();
});

test("portal -- mounted", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	check(container);
	container.remove();
});

test("portal -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	check(container);
	container.remove();
});

function check(container: HTMLElement) {
	// The content is in the target, not in place
	expect(queryByText(container, /Popup/)).toBeNull();
	expect(getByText(target, "Popup 0 (dark)")).toBeInTheDocument();
	expect(getByText(container, "before")).toBeInTheDocument();
	expect(getByText(container, "after")).toBeInTheDocument();
	// Its mount callbacks run once it's in the target
	expect(getByText(container, "mounted in portal-target")).toBeInTheDocument();

	// It stays reactive, and its events work
	fireEvent.click(getByText(target, "increment"));
	expect(getByText(target, "Popup 1 (dark)")).toBeInTheDocument();

	// Clearing the region around it removes it from the target, and nothing
	// in place
	fireEvent.click(getByText(container, "toggle"));
	expect(queryByText(target, /Popup/)).toBeNull();
	expect(target.childNodes).toHaveLength(0);
	expect(getByText(container, "before")).toBeInTheDocument();
	expect(getByText(container, "after")).toBeInTheDocument();

	// And it comes back
	fireEvent.click(getByText(container, "toggle"));
	expect(getByText(target, "Popup 1 (dark)")).toBeInTheDocument();
}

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
	const component = await importComponent(
		import.meta.filename.replace("special-portal", "portal-only"),
		onlySource,
		"client",
	);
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
