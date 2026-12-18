import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// An effect that stops reading a property (a read behind `&&`) drops its
// subscription; another effect on the same property that's removed later (the
// `@if` branch) must not take the property's remaining subscriptions with it
const source = `
export default function ConstDroppedRead($props: { view: { state: string; pending?: string } }) {
	@render {
		@const busy = $props.view.state === "waiting" && !$props.view.pending
		<p class={busy ? "busy" : "free"}></p>
		@if ($props.view.pending) {
			<p class="box">{$props.view.pending}</p>
		}
	}
}
`;

test("dropping a conditional read keeps other effects subscribed", async () => {
	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	const view = $watch({ state: "running", pending: undefined as string | undefined });
	mountComponent(container, component, { view });

	view.pending = "one";
	view.state = "waiting";
	await Promise.resolve();
	expect(container.querySelector(".box")).toHaveTextContent("one");

	// The @const stops reading `pending`, and the @if branch is cleared
	view.state = "running";
	view.pending = undefined;
	await Promise.resolve();
	expect(container.querySelector(".box")).toBeNull();

	view.pending = "two";
	await Promise.resolve();
	expect(container.querySelector(".box")).toHaveTextContent("two");
});
