import { getByPlaceholderText, queryByPlaceholderText } from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { mount } from "@torpor/view";
import { expect, test } from "vite-plus/test";
import Input from "./components/InputTest.torp";
import TypedInputTest from "./components/TypedInputTest.torp";

test("Input", async () => {
	let props = { value: "" };

	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, Input, props);

	expect(queryByPlaceholderText(container, "Name...")).not.toBeNull();

	await userEvent.type(getByPlaceholderText(container, "Name..."), "Greg");
	expect(props.value).toBe("Greg");
});

test("Input sets its type", () => {
	const container = document.createElement("div");
	mount(container, TypedInputTest);
	const input = container.querySelector("input")!;
	expect(input.type).toBe("number");
	expect(input.getAttribute("type")).toBe("number");
});
