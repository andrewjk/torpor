import {
	getByPlaceholderText,
	getByText,
	queryByPlaceholderText,
	queryByText,
} from "@testing-library/dom";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { $watch, mount } from "@torpor/view";
import { expect, test, vi } from "vite-plus/test";
import AsyncFormTest from "./components/AsyncFormTest.torp";
import AsyncSubmitFormTest from "./components/AsyncSubmitFormTest.torp";
import FormComponent from "../../src/Form/Form.torp";
import Form from "./components/FormTest.torp";
import PendingFormTest from "./components/PendingFormTest.torp";
import RefillFormTest from "./components/RefillFormTest.torp";
import ServerIssuesFormTest from "./components/ServerIssuesFormTest.torp";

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

/**
 * Clicks the submit button of a form whose `onsubmit` returns a promise that
 * resolves to `answer`, and reports whether the native submit was prevented
 * synchronously and whether the form was sent afterwards.
 */
async function submitWithAsyncAnswer(answer: boolean | void) {
	const container = document.createElement("div");
	document.body.appendChild(container);

	let resolve!: (value: boolean | void) => void;
	const onsubmit = () => new Promise<boolean | void>((r) => (resolve = r));
	mount(container, AsyncSubmitFormTest, { onsubmit });

	const submit = vi.spyOn(HTMLFormElement.prototype, "submit").mockImplementation(() => {});
	let prevented: boolean | undefined;
	const listener = (e: Event) => {
		prevented = e.defaultPrevented;
	};
	document.addEventListener("submit", listener);

	await userEvent.click(getByText(container, "Delete"));
	document.removeEventListener("submit", listener);

	// Nothing is sent while the handler is still deciding
	const sentBeforeAnswer = submit.mock.calls.length > 0;
	resolve(answer);
	await new Promise((r) => setTimeout(r));
	const sent = submit.mock.calls.length > 0;
	submit.mockRestore();
	container.remove();

	return { prevented, sentBeforeAnswer, sent };
}

test("An async onsubmit stops the native submit until it answers", async () => {
	const result = await submitWithAsyncAnswer(false);
	expect(result).toEqual({ prevented: true, sentBeforeAnswer: false, sent: false });
});

test("An async onsubmit that lets the submit through sends the form afterwards", async () => {
	const result = await submitWithAsyncAnswer(true);
	expect(result).toEqual({ prevented: true, sentBeforeAnswer: false, sent: true });
});

test("Form is pending until its submit has been handled", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	let finish!: () => void;
	const onformsubmit = vi.fn(
		(e: SubmitEvent) =>
			new Promise<void>((resolve) => {
				e.preventDefault();
				finish = resolve;
			}),
	);
	mount(container, PendingFormTest, {}, undefined, {
		TorporBuildContext: { onformsubmit },
	});

	expect(queryByText(container, "Idle")).not.toBeNull();

	await userEvent.click(getByText(container, "Save"));
	expect(onformsubmit).toHaveBeenCalledTimes(1);
	expect(queryByText(container, "Saving")).not.toBeNull();
	expect(getByText(container, "Save")).toBeDisabled();
	expect(container.querySelector("form")).toHaveAttribute("aria-busy", "true");

	finish();
	await new Promise((resolve) => setTimeout(resolve));
	expect(queryByText(container, "Idle")).not.toBeNull();
	expect(getByText(container, "Save")).not.toBeDisabled();
	expect(container.querySelector("form")).not.toHaveAttribute("aria-busy");
});

test("Form shows its own server action's issues on its fields", async () => {
	const $page = $watch({
		form: { message: "Invalid", issues: [{ message: "Title is taken", path: ["title"] }] },
		formAction: "save",
	} as { form?: any; formAction?: string });

	const own = document.createElement("div");
	mount(own, ServerIssuesFormTest, { action: "?/save" }, undefined, { $page });
	expect(queryByText(own, "Title is taken")).not.toBeNull();

	// Another form on the page isn't touched
	const other = document.createElement("div");
	mount(other, ServerIssuesFormTest, { action: "?/publish" }, undefined, { $page });
	expect(queryByText(other, "Title is taken")).toBeNull();

	// A form without an action posts to the default action
	$page.formAction = "default";
	const plain = document.createElement("div");
	mount(plain, ServerIssuesFormTest, {}, undefined, { $page });
	expect(queryByText(plain, "Title is taken")).not.toBeNull();

	// A later result replaces them
	$page.form = { issues: [{ message: "Too short", path: [{ key: "title" }] }] };
	expect(queryByText(plain, "Too short")).not.toBeNull();
	expect(queryByText(plain, "Title is taken")).toBeNull();
});

test("Form gets back the values entered before a failed submit", async () => {
	// After a no-javascript submit that failed, the page re-renders with the
	// data its loads returned, and what the user entered in $page.formValues
	const $page = $watch({
		form: { issues: [{ message: "Title is taken", path: ["title"] }] },
		formAction: "save",
		formValues: { title: "Entered" },
	} as { form?: any; formAction?: string; formValues?: Record<string, string> });

	const own = document.createElement("div");
	mount(own, RefillFormTest, { action: "?/save" }, undefined, { $page });
	expect(getByPlaceholderText(own, "Title...")).toHaveValue("Entered");
	// A field that wasn't sent back keeps its loaded value
	expect(getByPlaceholderText(own, "Body...")).toHaveValue("Loaded body");
	expect(queryByText(own, "Title is taken")).not.toBeNull();

	// Another form on the page keeps its own data
	const other = document.createElement("div");
	mount(other, RefillFormTest, { action: "?/publish" }, undefined, { $page });
	expect(getByPlaceholderText(other, "Title...")).toHaveValue("Loaded");
});

test("Server issues are cleared when the form is submitted again", async () => {
	const $page = $watch({
		form: { issues: [{ message: "Title is taken", path: ["title"] }] },
		formAction: "save",
	});
	const onformsubmit = vi.fn((e: SubmitEvent) => e.preventDefault());
	const container = document.createElement("div");
	document.body.appendChild(container);
	mount(container, ServerIssuesFormTest, { action: "?/save" }, undefined, {
		$page,
		TorporBuildContext: { onformsubmit },
	});
	expect(queryByText(container, "Title is taken")).not.toBeNull();

	// The submit isn't blocked by them, and they go
	await userEvent.click(getByText(container, "Save"));
	expect(onformsubmit).toHaveBeenCalledTimes(1);
	expect(queryByText(container, "Title is taken")).toBeNull();
});

test("Form names its queries for the submit", async () => {
	const container = document.createElement("div");
	document.body.appendChild(container);
	const props = $watch({
		queries: [{ key: "/api/posts" }, { key: "/api/posts/5?full=true" }] as { key: string }[],
	});
	mount(container, FormComponent, props);

	const form = container.querySelector("form")!;
	expect(form.dataset.tQueries).toBe(JSON.stringify(["/api/posts", "/api/posts/5?full=true"]));

	props.queries = [];
	expect(form).not.toHaveAttribute("data-t-queries");
});
