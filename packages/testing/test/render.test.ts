import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import { cleanup, fireEvent, render, screen } from "../src/index.ts";
import Badge from "./components/Badge.torp";
import Card from "./components/Card.torp";
import Counter from "./components/Counter.torp";
import Later from "./components/Later.torp";
import Theme from "./components/Theme.torp";

test("render -- renders a component with props, and its events update it", () => {
	const { getByText, getByRole, container } = render(Counter, { props: { start: 5 } });

	expect(container.isConnected).toBe(true);
	expect(getByText("Count: 5")).toBeInTheDocument();
	fireEvent.click(getByRole("button", { name: "Increment" }));
	expect(getByText("Count: 6")).toBeInTheDocument();

	// screen queries the whole document
	expect(screen.getByRole("heading", { name: "Counter" })).toBeInTheDocument();
});

test("render -- rerender updates props in place, keeping state", () => {
	const { getByText, getByRole, rerender, props } = render(Counter, {
		props: { label: "First" },
	});
	fireEvent.click(getByRole("button"));

	rerender({ label: "Second" });
	expect(getByRole("heading", { name: "Second" })).toBeInTheDocument();
	expect(getByText("Count: 1")).toBeInTheDocument();

	// The returned props are watched too
	props.label = "Third";
	expect(getByRole("heading", { name: "Third" })).toBeInTheDocument();
});

test("render -- unmount removes the component and runs its cleanups", () => {
	const { unmount, container } = render(Counter);
	expect(document.body.dataset.counters).toBe("1");

	unmount();
	expect(container.isConnected).toBe(false);
	expect(document.body.dataset.counters).toBe("0");
	expect(screen.queryByText("Count: 0")).toBeNull();

	// Unmounting twice is harmless
	unmount();
});

test("cleanup -- removes everything that was rendered", () => {
	render(Counter, { props: { label: "One" } });
	render(Counter, { props: { label: "Two" } });
	expect(screen.getAllByRole("button")).toHaveLength(2);
	expect(document.body.dataset.counters).toBe("2");

	cleanup();
	expect(screen.queryAllByRole("button")).toHaveLength(0);
	expect(document.body.dataset.counters).toBe("0");
});

test("cleanup -- runs after each test (from the vitest setup file)", () => {
	expect(document.body.children).toHaveLength(0);
	render(Counter);
});

test("cleanup -- ran after the previous test", () => {
	expect(document.body.children).toHaveLength(0);
	expect(document.body.dataset.counters).toBe("0");
});

test("render -- slots as HTML, components and fallbacks", () => {
	const { getByText, getByRole, container } = render(Card, {
		props: { title: "Hello" },
		slots: { _: "<p>Some <b>body</b> text</p>" },
	});
	expect(getByRole("heading", { name: "Hello" })).toBeInTheDocument();
	expect(container.querySelector("p b")).toHaveTextContent("body");
	expect(getByText("No footer")).toBeInTheDocument();

	cleanup();

	const second = render(Card, {
		props: { title: "Again" },
		slots: {
			_: "plain text",
			footer: { component: Badge, props: { text: "New" } },
		},
	});
	expect(second.container).toHaveTextContent("plain text");
	expect(second.container.querySelector(".badge")).toHaveTextContent("New");
	expect(second.queryByText("No footer")).toBeNull();
});

test("render -- context is passed to the component", () => {
	const { getByText } = render(Theme, { context: { theme: "dark" } });
	expect(getByText("Theme: dark")).toBeInTheDocument();
});

test("render -- async content with findBy queries", async () => {
	const { getByText, findByText } = render(Later);
	expect(getByText("Loading")).toBeInTheDocument();
	expect(await findByText("Result: done")).toBeInTheDocument();
});

test("render -- into a given container", () => {
	const container = document.body.appendChild(document.createElement("main"));
	const { getByText } = render(Counter, { container });
	expect(container.querySelector("p")).toHaveTextContent("Count: 0");
	expect(getByText("Count: 0")).toBeInTheDocument();
	cleanup();
	// A given container is left in place, emptied
	expect(container.isConnected).toBe(true);
	expect(container.childNodes).toHaveLength(0);
	container.remove();
});
