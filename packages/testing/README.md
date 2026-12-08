# @torpor/testing

Render Torpor components in tests, and query them with
[Testing Library](https://testing-library.com/docs/dom-testing-library/intro).

```bash
npm install --save-dev @torpor/testing vitest jsdom
```

## Setup

Compile `.torp` files with [@torpor/unplugin](../unplugin) in a DOM test
environment, and clean up after each test:

```ts
// vite.config.ts (or vitest.config.ts)
import torpor from "@torpor/unplugin/vite";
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
import torpor from "@torpor/unplugin/vite";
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

### Testing Library

Everything from `@testing-library/dom` is re-exported: `screen`,
`fireEvent`, `within`, `waitFor` and so on. For more realistic interactions,
use `@testing-library/user-event` alongside it, and for matchers like
`toBeInTheDocument`, `@testing-library/jest-dom`.

## Server rendering

To test what a whole route renders on the server, use `runTest` from
`@torpor/build/test`.
