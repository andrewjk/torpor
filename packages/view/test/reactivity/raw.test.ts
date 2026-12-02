import { queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $raw from "../../src/watch/$raw";
import $run from "../../src/watch/$run";
import $watch from "../../src/watch/$watch";
import { proxyDataSymbol } from "../../src/watch/symbols";
import hydrateComponent from "../hydrateComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

test("$raw objects aren't proxied", () => {
	const handles = new Map<string, number>();
	const instance = $raw({ handles, items: [1, 2] });
	const $state = $watch({ instance });

	// The object is returned as it is, so identity checks and internal
	// collections work, and it isn't changed
	expect($state.instance).toBe(instance);
	expect($state.instance.handles).toBe(handles);
	expect(($state.instance as any)[proxyDataSymbol]).toBeUndefined();
	expect(Object.keys(instance)).toEqual(["handles", "items"]);
	expect($watch(instance)).toBe(instance);

	// Arrays can be marked too
	const list = $raw([1, 2, 3]);
	expect($watch({ list }).list).toBe(list);
});

test("replacing a $raw object is reactive, changing inside it isn't", () => {
	const $state = $watch({ instance: $raw({ count: 1 }) });
	let runs = 0;
	let seen = 0;
	$run(() => {
		runs += 1;
		seen = $state.instance.count;
	});
	expect(runs).toBe(1);

	$state.instance.count = 2;
	expect(runs).toBe(1);

	$state.instance = $raw({ count: 3 });
	expect(runs).toBe(2);
	expect(seen).toBe(3);
});

const source = `
export default function Raw() {
	const instance = $raw({ label: "raw label" });
	const $state = $watch({ instance });
	@render {
		<p>{$state.instance === instance ? "same" : "proxied"}</p>
		<p>{$state.instance.label}</p>
	}
}
`;

test("$raw in a component -- mounted", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component);

	check(container);
});

test("$raw in a component -- hydrated", async () => {
	const container = document.createElement("div");
	const clientComponent = await importComponent(import.meta.filename, source, "client");
	const serverComponent = await importComponent(import.meta.filename, source, "server");
	await hydrateComponent(container, clientComponent, serverComponent);

	check(container);
});

function check(container: HTMLElement) {
	expect(queryByText(container, "same")).not.toBeNull();
	expect(queryByText(container, "raw label")).not.toBeNull();
}
