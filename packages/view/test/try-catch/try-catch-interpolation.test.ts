import { queryByText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function TryCatchInterpolation($props: { danger: boolean }) {
	function maybeThrow() {
		if ($props.danger) throw new Error("boom");
		return "ok";
	}

	@render {
		@try {
			<p>Value: {maybeThrow()}</p>
		} catch (err) {
			<p class="error">Caught: {err.message}</p>
		}
	}
}
`;

test("try catch -- recovers from an error thrown in an interpolation", async () => {
	let $state = $watch({ danger: true });

	const container = document.createElement("div");
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(container, component, $state);

	checkError(container);

	// The erroring read is in the text's own effect, not the @try control:
	// the boundary holds what that effect read, so flipping it re-runs the
	// try branch
	$state.danger = false;

	checkOk(container);
});

function checkOk(container: HTMLElement) {
	expect(queryByText(container, "Value: ok")).not.toBeNull();
	expect(queryByText(container, "Caught: boom")).toBeNull();
}

function checkError(container: HTMLElement) {
	expect(queryByText(container, "Value: ok")).toBeNull();
	expect(queryByText(container, "Caught: boom")).not.toBeNull();
}
