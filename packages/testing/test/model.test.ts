import "@testing-library/jest-dom/vitest";
import { expect, test } from "vite-plus/test";
import { deferred, fireEvent, render, screen } from "../src/index.ts";
import CartView from "./components/CartView.torp";
import { createCart } from "./components/cart.ts";

// The model on its own, with no rendering

test("model -- actions change its state", () => {
	const cart = createCart({ save: async () => {} });
	cart.add("Apple");
	cart.add("Pear");
	expect(cart.state.items).toEqual(["Apple", "Pear"]);
});

test("model -- a test settles the API call when it chooses", async () => {
	const saved = deferred();
	let sent: string[] = [];
	const cart = createCart(
		{
			save: (items) => {
				sent = items;
				return saved.promise;
			},
		},
		{ items: ["Apple"] },
	);

	const saving = cart.save();
	expect(sent).toEqual(["Apple"]);
	expect(cart.state.saving).toBe(true);

	saved.resolve();
	await saving;
	expect(cart.state).toEqual({ items: [], saving: false, error: "" });
});

test("model -- a failed call", async () => {
	const saved = deferred();
	const cart = createCart({ save: () => saved.promise }, { items: ["Apple"] });

	const saving = cart.save();
	saved.reject(new Error("offline"));
	await saving;
	expect(cart.state).toEqual({ items: ["Apple"], saving: false, error: "Couldn't save the cart" });
});

// The model through its component

test("model -- driven through the component", async () => {
	const saved = deferred();
	const cart = createCart({ save: () => saved.promise }, { items: ["Apple"] });
	render(CartView, { props: { cart } });

	fireEvent.click(screen.getByRole("button", { name: "Add an apple" }));
	expect(screen.getByText("2 items")).toBeInTheDocument();

	fireEvent.click(screen.getByRole("button", { name: "Save" }));
	expect(screen.getByRole("button", { name: "Saving" })).toBeDisabled();

	saved.reject(new Error("offline"));
	expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the cart");
	expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
	expect(screen.getByText("2 items")).toBeInTheDocument();
});
