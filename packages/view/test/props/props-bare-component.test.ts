import "@testing-library/jest-dom/vitest";
import { queryByText } from "@testing-library/dom";
import { expect, test } from "vite-plus/test";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// A child whose props are all optional, used without attributes: it reads
// `$props.trail` without `?.`, as its type says `$props` is always there
const source = `
function Breadcrumbs($props: { trail?: string[] }) {
	@render {
		<p>Trail: {($props.trail ?? []).join(" / ") || "home"}</p>
	}
}

export default function Page() {
	@render {
		<Breadcrumbs />
	}
}
`;

test("a component used with no attributes gets empty props -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	expect(queryByText(container, "Trail: home")).not.toBeNull();
});

test("a component used with no attributes gets empty props -- server", async () => {
	const server = await importComponent(import.meta.filename, source, "server");
	const { body } = await server(undefined);

	expect(body).toContain("Trail: home");
});

test("a component used with no attributes gets empty props -- hydrated", async () => {
	const container = document.createElement("div");
	const client = await importComponent(import.meta.filename, source, "client");
	const server = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, client, server);

	expect(queryByText(container, "Trail: home")).not.toBeNull();
});
