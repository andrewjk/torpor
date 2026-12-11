# torpor/vite

A [Vite](https://vite.dev) plugin to compile Torpor `.torp` components. It
also works as a Rollup or Rolldown plugin.

Sites built with [torpor/build](../build) set this up for you. Use it
directly to add Torpor components to another Vite project. For webpack,
Rspack, esbuild, Astro or Nuxt, use [torpor/unplugin](../unplugin), which
wraps this plugin.

## Installation

```bash
npm install --save-dev @torpor/vite
npm install @torpor/view
```

## Usage

```ts
// vite.config.ts
import torpor from "@torpor/vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [torpor()],
});
```

Imports of `.torp` files are compiled into components, and their `@style`
sections into scoped CSS. Packages that ship `.torp` files (like
`@torpor/ui`) are compiled too.

## Options

- `server`: compile components for the server, to render HTML
- `dev`: whether the plugin is running in a dev environment
- `test`: compile components for the server by default, for tests (see
  below)
- `preserveWhitespace`: keep whitespace-only text nodes in templates, which
  are trimmed by default
- `hmr`: under Vite's dev server, swap edited components in place and keep
  the state their scripts created with `$watch` (default `true`; see below)

## Hot reloading

Under Vite's dev server, editing a `.torp` file re-renders the components in
it where they are on the page, without reloading it. Each component's `$watch`
state is carried over to the new version, matched by the order of its
`$watch` calls: data values are kept for keys the old and new state share,
while getters, methods and new keys come from the new code (so editing an
initial value doesn't show until the page is reloaded).

Components inside the edited one are created afresh, so their state is reset.
Editing a layout, or a file that exports anything besides its components,
reloads the page.

## Worker modules

A file whose name ends in `.worker.ts` (or `.js`, `.mts`, `.mjs`) and that
exports async functions is a worker module: when the page imports it, each
call runs in a Web Worker and returns a promise of the result. The plugin
builds each worker module's worker, adding itself to `worker.plugins` (after
any plugins you've set there). On the server, the module is imported as it
is. A `.worker.ts` file that the app starts itself with
`new Worker(new URL(...))`, and doesn't import, is left alone. See the
[Workers docs](https://torpor.dev/docs/workers).

## Testing

The `test: true` option compiles `.torp` components for the server by default, so tests can call them as functions and assert on the rendered `{ body, head }` (and `runTest` can render a whole site). Import a component with a `?client` query to compile (and mount) it client-side in the same project.

Server-rendering tests that import a `.torp` directly should instead run in a **Vite SSR environment**. Vite's ssr flag compiles server-side, and is what makes the plugin resolve `@torpor/view` to its server runtime (`@torpor/view/ssr`) for shared `.ts`/`.js` modules — without it, a helper like `@torpor/ui`'s `createItemGroup` keeps the client `$cache` and throws `$cache must be used in a getter` during SSR. Server-compiled `.torp` files already import `@torpor/view/ssr` directly; the ssr flag covers the plain modules the compiler doesn't touch.

In Vitest the built-in `jsdom` and `happy-dom` environments are `viteEnvironment: "client"`, so `test: true` alone does **not** trigger that resolution. Use a separate test project with a DOM-shimmed SSR environment, and name server-rendering tests `*-ssr.test.ts` so the two projects' globs don't overlap:

```ts
// test/ssr-dom-env.ts
import { builtinEnvironments } from "vitest/runtime";

export default {
	...builtinEnvironments["happy-dom"], // or "jsdom"
	name: "ssr-dom",
	viteEnvironment: "ssr",
};
```

```ts
// vitest.config.ts
export default defineConfig({
	test: {
		projects: [
			{
				plugins: [torpor({ test: true })],
				test: {
					name: "ssr",
					environment: "./test/ssr-dom-env.ts",
					include: ["test/**/*-ssr.test.ts"],
				},
			},
			{
				plugins: [torpor()],
				test: {
					name: "client",
					environment: "jsdom",
					exclude: ["test/**/*-ssr.test.ts"],
				},
			},
		],
	},
});
```

The two must be separate projects: a `viteEnvironment: "ssr"` project resolves `@torpor/view` to the server runtime for _everything_, so `mount`/`hydrate` hit the server stubs that throw. Keep client mounting in a `client` project. (The `node` environment is already `viteEnvironment: "ssr"` if the SSR tests don't need a DOM.)

The same setup is exercised in this repo's `packages/unplugin/test` and `packages/ui/test` (see their `vitest.config.ts` / `ssr-dom-env.ts`).
