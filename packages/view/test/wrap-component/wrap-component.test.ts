import "@testing-library/jest-dom/vitest";
import { queryByText } from "@testing-library/dom";
import { expect, test } from "vite-plus/test";
import wrapComponent from "../../src/render/wrapComponent";
import serverWrapComponent from "../../src/ssr/wrapServerComponent";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function Greeting($props: { greeting: string; name: string }) {
	@render {
		<p>{$props.greeting}, {$props.name}</p>
	}
}
`;

test("a wrapped component gets the mapped props -- mounted", async () => {
	const component = await importComponent(import.meta.filename, source, "client");
	const wrapped = wrapComponent(component, (props) => ({ ...props, greeting: "Hello" }));
	const container = document.createElement("div");
	mountComponent(container, wrapped, { name: "Ada" });

	expect(queryByText(container, "Hello, Ada")).not.toBeNull();
});

test("a wrapped component gets the mapped props -- server", async () => {
	const component = await importComponent(import.meta.filename, source, "server");
	const wrapped: any = serverWrapComponent(component, (props) => ({
		...props,
		greeting: "Hello",
	}));
	const { body } = await wrapped({ name: "Ada" });

	expect(body).toContain("Hello, Ada");
});

test("a wrapped component with no props gets an empty object to map", async () => {
	const component = await importComponent(import.meta.filename, source, "client");
	let received: unknown;
	const wrapped = wrapComponent(component, (props) => {
		received = props;
		return { greeting: "Hi", name: "there" };
	});
	const container = document.createElement("div");
	mountComponent(container, wrapped);

	expect(received).toEqual({});
	expect(queryByText(container, "Hi, there")).not.toBeNull();
});
