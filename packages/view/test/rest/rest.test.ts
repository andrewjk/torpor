import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function Parent($props: { title: string; extra?: string }) {
	@render {
		<Link href="/a" tone="loud" title={$props.title} data-extra={$props.extra} />
	}
}

function Link($props: { href: string; tone: string; [key: string]: any }) {
	const rest = $rest($props, "tone");

	@render {
		<a {...rest} class={$props.tone}>Go</a>
	}
}
`;

test("$rest -- mounted", async () => {
	const $state = $watch({ title: "First" } as { title: string; extra?: string });
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, $state);

	check(container, $state);
});

test("$rest -- hydrated", async () => {
	const $state = $watch({ title: "First" } as { title: string; extra?: string });
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent, $state);

	check(container, $state);
});

test("$rest -- server", async () => {
	const component = await importComponent(import.meta.filename, source, "server");
	const { body } = await component({ title: "First" });
	expect(body).toContain(`<a href="/a" title="First" class="loud">Go</a>`);
});

function check(container: HTMLElement, $state: any) {
	const a = container.querySelector("a")!;
	expect(a).toHaveAttribute("href", "/a");
	expect(a).toHaveAttribute("title", "First");
	expect(a).not.toHaveAttribute("tone");
	expect(a).toHaveAttribute("class", "loud");

	$state.title = "Second";
	expect(a).toHaveAttribute("title", "Second");
	$state.extra = "x";
	expect(a).toHaveAttribute("data-extra", "x");
	$state.extra = undefined;
	expect(a).not.toHaveAttribute("data-extra");
}
