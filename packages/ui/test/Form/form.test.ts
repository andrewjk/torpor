import {
	getByPlaceholderText,
	getByText,
	queryByPlaceholderText,
	queryByText,
} from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { mount } from "@torpor/view";
import { expect, test } from "vite-plus/test";
import AsyncFormTest from "./components/AsyncFormTest.torp";
import FormComponent from "../../src/Form/Form.torp";
import Form from "./components/FormTest.torp";

test("Form", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, Form);

	// Label, input, message
	expect(queryByText(container, "Name:")).not.toBeNull();
	expect(queryByPlaceholderText(container, "Name...")).not.toBeNull();
	expect(queryByText(container, "Name is required!")).toBeNull();

	// Label `for` should be automatically hooked up
	expect(queryByPlaceholderText(container, "Name...")).toHaveAttribute("id", "name-id");
	expect(queryByText(container, "Name:")).toHaveAttribute("for", "name-id");

	// Validation should be fired on submit
	await userEvent.click(getByText(container, "Submit"));
	expect(queryByText(container, "Name is required!")).not.toBeNull();

	// After submitting, validation should fire on input
	await userEvent.type(getByPlaceholderText(container, "Name..."), "G");
	expect(queryByText(container, "Name is required!")).toBeNull();
});

test("Invalid submit is prevented synchronously", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, Form);

	let prevented: boolean | undefined;
	const listener = (e: Event) => {
		prevented = e.defaultPrevented;
	};
	document.addEventListener("submit", listener);

	await userEvent.click(getByText(container, "Submit"));

	document.removeEventListener("submit", listener);
	expect(prevented).toBe(true);
});

test("Invalid async submit is prevented synchronously", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, AsyncFormTest);

	let prevented: boolean | undefined;
	const listener = (e: Event) => {
		prevented = e.defaultPrevented;
	};
	document.addEventListener("submit", listener);

	await userEvent.click(getByText(container, "Submit"));

	document.removeEventListener("submit", listener);
	expect(prevented).toBe(true);
	// The async validation resolves and shows the field error
	await Promise.resolve();
	expect(queryByText(container, "Name is required!")).not.toBeNull();
});

test("A form without a schema keeps the browser's own validation", () => {
	const container = document.createElement("div");
	mount(container, FormComponent, {});

	// Nothing else validates it, so `required`, `type="email"` etc. must work
	expect(container.querySelector("form")).not.toHaveAttribute("novalidate");
});

test("A form with a schema replaces the browser's own validation", () => {
	const container = document.createElement("div");
	mount(container, Form);

	expect(container.querySelector("form")).toHaveAttribute("novalidate");
});
