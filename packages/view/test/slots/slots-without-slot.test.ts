import { queryAllByText, queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// A component that reads `$slots` without rendering a `<slot>` still gets it
const source = `
export default function SlotsWithoutSlot() {
	@render {
		<Probe>
			<fill name="extra"><span>extra content</span></fill>
		</Probe>
		<Probe />
	}
}

function Probe() {
	const names = () => Object.keys($slots ?? {}).join(",") || "none";
	@render {
		<p>slots: {names()}</p>
		@if ($slots?.extra) {
			<p>has extra</p>
		}
	}
}
`;

test("$slots without a slot -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	check(container);
});

test("$slots without a slot -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	check(container);
});

function check(container: HTMLElement) {
	expect(queryByText(container, "slots: extra")).not.toBeNull();
	expect(queryByText(container, "slots: none")).not.toBeNull();
	expect(queryAllByText(container, "has extra")).toHaveLength(1);
}
