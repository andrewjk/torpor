# @torpor/testing

Render Torpor components in tests, and query them with
[Testing Library](https://testing-library.com/docs/dom-testing-library/intro).

```bash
npm install --save-dev @torpor/testing vitest jsdom
```

## Setup

Compile `.torp` files with [@torpor/vite](../vite) in a DOM test
environment, and clean up after each test:

```ts
// vite.config.ts (or vitest.config.ts)
import torpor from "@torpor/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [torpor()],
	test: {
		environment: "jsdom",
		setupFiles: ["@torpor/testing/vitest"],
	},
});
```

`@torpor/testing/vitest` removes whatever was rendered after each test. With
Vitest's `globals: true` (or Jest, or Mocha) that happens without it.

### With Vite+

Projects made with `@torpor/create-build` run their tests with
[Vite+](https://viteplus.dev) (`vp test`) and come set up already. Vite+ ships
its own copy of Vitest, imported from `vite-plus/test`, so use the
`@torpor/testing/vite-plus` setup file instead:

```ts
// vitest.config.ts
import torpor from "@torpor/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [torpor()],
	test: {
		environment: "jsdom",
		setupFiles: ["@torpor/testing/vite-plus"],
	},
});
```

Plain Vitest can't be installed with npm beside the `vite` alias that those
projects use (`npm:@voidzero-dev/vite-plus-core`), as Vitest asks for Vite 6
to 8.

Don't set the plugin's `test` option: it compiles components for the server.

## Example

```torp
// Counter.torp
export default function Counter($props: { start?: number }) {
	let $state = $watch({ count: $props.start ?? 0 });

	@render {
		<p>Count: {$state.count}</p>
		<button onclick={() => $state.count++}>Increment</button>
	}
}
```

```ts
// Counter.test.ts
import { fireEvent, render, screen } from "@torpor/testing";
import { expect, test } from "vitest";
import Counter from "./Counter.torp";

test("counts", () => {
	render(Counter, { props: { start: 5 } });

	fireEvent.click(screen.getByRole("button", { name: "Increment" }));

	expect(screen.getByText("Count: 6")).toBeTruthy();
});
```

Effects run synchronously, so a change is in the DOM as soon as the event or
`rerender` call returns. For async content (`$async`, `@await`), use the
`findBy` queries or `waitFor`.

## Testing state and logic

A component that holds a lot of logic is easier to test if that logic lives
in a model: a function that creates `$watch` state and returns it with the
actions that change it. Pass the model whatever it calls out to, like an API,
so that a test can pass a fake one.

```ts
// cart.ts
import { $watch } from "@torpor/view";

export interface CartState {
	items: string[];
	saving: boolean;
	error: string;
}

export interface Cart {
	state: CartState;
	add: (item: string) => void;
	save: () => Promise<void>;
}

export function createCart(
	api: { save: (items: string[]) => Promise<void> },
	initial: Partial<CartState> = {},
): Cart {
	const state = $watch<CartState>({ items: [], saving: false, error: "", ...initial });

	return {
		state,
		add(item) {
			state.items.push(item);
		},
		async save() {
			state.saving = true;
			state.error = "";
			try {
				await api.save([...state.items]);
				state.items = [];
			} catch {
				state.error = "Couldn't save the cart";
			} finally {
				state.saving = false;
			}
		},
	};
}
```

```torp
// CartView.torp
import type { Cart } from "./cart.ts";

export default function CartView($props: { cart: Cart }) {
	const cart = $props.cart;

	@render {
		<p>{cart.state.items.length} items</p>
		<button onclick={() => cart.add("Apple")}>Add an apple</button>
		<button onclick={cart.save} disabled={cart.state.saving}>
			{cart.state.saving ? "Saving" : "Save"}
		</button>
		@if (cart.state.error) {
			<p role="alert">{cart.state.error}</p>
		}
	}
}
```

The app creates the model with its real API and passes it to the component
(or shares it through `$context`). A test can then check the model on its
own, starting from whatever state it needs, with no rendering:

```ts
import { deferred } from "@torpor/testing";
import { expect, test } from "vitest";
import { createCart } from "./cart.ts";

test("saves the cart", async () => {
	const saved = deferred();
	const cart = createCart({ save: () => saved.promise }, { items: ["Apple"] });

	// The call is in flight until the test settles it
	const saving = cart.save();
	expect(cart.state.saving).toBe(true);

	saved.resolve();
	await saving;
	expect(cart.state).toEqual({ items: [], saving: false, error: "" });
});
```

Or drive the same model through its component:

```ts
import { deferred, fireEvent, render, screen } from "@torpor/testing";
import { expect, test } from "vitest";
import CartView from "./CartView.torp";
import { createCart } from "./cart.ts";

test("shows a failed save", async () => {
	const saved = deferred();
	const cart = createCart({ save: () => saved.promise }, { items: ["Apple"] });
	render(CartView, { props: { cart } });

	fireEvent.click(screen.getByRole("button", { name: "Save" }));
	expect(screen.getByRole("button", { name: "Saving" })).toBeDisabled();

	saved.reject(new Error("offline"));
	expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the cart");
});
```

For delays (`setTimeout`, debouncing), use your test framework's fake timers,
like Vitest's `vi.useFakeTimers()` and `vi.advanceTimersByTime(ms)`.

## API

### `render(Component, options?)`

Renders a component into a new `<div>` in `document.body`.

Options:

- `props`: the component's props
- `slots`: its slots, keyed by name (`_` is the default slot). Each is an HTML
  string, a component (`{ component: Badge, props: { text: "New" } }`), or a
  slot render function
- `context`: the root `$context` for the component and its children
- `container`: an element to render into instead (it must have no child
  elements)
- `baseElement`: the element that the returned queries search (defaults to
  the container's parent, or `document.body`)

Returns Testing Library's queries bound to `baseElement` (`getByText`,
`findByRole` and the rest), and:

- `container` and `baseElement`
- `props`: the component's props, which are watched, so setting one updates
  the component
- `rerender(props)`: updates some props, keeping the component's state
- `unmount()`: removes the component and runs its cleanups
- `debug(element?)`: logs the rendered DOM
- `asFragment()`: returns a copy of the rendered DOM

### `cleanup()`

Removes every component that `render` rendered.

### `deferred()`

Returns `{ promise, resolve, reject }`: a promise that the test settles when
it chooses. Return `promise` from a fake function to check the state while
the call is in flight, then call `resolve(value)` or `reject(error)`.

### Testing Library

Everything from `@testing-library/dom` is re-exported: `screen`,
`fireEvent`, `within`, `waitFor` and so on. For more realistic interactions,
use `@testing-library/user-event` alongside it, and for matchers like
`toBeInTheDocument`, `@testing-library/jest-dom`.

## Server rendering

To test what a whole route renders on the server, use `runTest` from
`@torpor/build/test`.
