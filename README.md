# Torpor

[Torpor](https://torpor.dev/) is a full-stack JavaScript framework that aims
for simplicity and completeness.

## Features

- Components are functions in `.torp` files, with script, markup and styles
- Logic in markup with `@if`, `@for`, `@switch`, `@await` and `@try`, plus
  `@replace`, `@const`, `@function`, `@html`, `@console` and `@debugger`
- Fine-grained reactivity through proxies (`$watch`, `$run`, `$cache` and
  more), which work in any JavaScript file, not just components
- Async getters with loading and error boundaries
- Scoped styles, two-way binding, slots, context, transitions and portals
- Server rendering with hydration
- A site and app framework with routing, layouts, data loading, form actions,
  API endpoints and prerendering
- An accessible, unstyled component library
- Editor support through a language server, a VS Code extension, type
  checking and a Prettier plugin

## Packages

| Package                                                              | What it is                                                     |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| [@torpor/view](./packages/view)                                      | Components, reactivity, mounting and server rendering          |
| [@torpor/build](./packages/build)                                    | The full-stack framework: routing, data, actions, endpoints    |
| [@torpor/create-build](./packages/create-build)                      | A starter template (`npm init @torpor/build`)                  |
| [@torpor/ui](./packages/ui)                                          | Accessible, unstyled components                                |
| [@torpor/vite](./packages/vite)                                      | Compiles `.torp` files with Vite (or Rollup)                   |
| [@torpor/unplugin](./packages/unplugin)                              | Compiles `.torp` files for webpack, Rspack, esbuild and others |
| [@torpor/adapter-node](./packages/adapters/adapter-node)             | Runs a site on Node                                            |
| [@torpor/adapter-cloudflare](./packages/adapters/adapter-cloudflare) | Deploys a site to Cloudflare Pages                             |
| [@torpor/adapter-electron](./packages/adapters/adapter-electron)     | Builds a site as an Electron desktop app                       |
| [@torpor/adapter-static](./packages/adapters/adapter-static)         | Deploys a site as static files                                 |
| [@torpor/adapter-vercel](./packages/adapters/adapter-vercel)         | Deploys a site to Vercel                                       |
| [@torpor/adapter-netlify](./packages/adapters/adapter-netlify)       | Deploys a site to Netlify                                      |
| [@torpor/driver-node](./packages/drivers/driver-node)                | Files on disk and SQLite, for a site's services                |
| [@torpor/driver-cloudflare](./packages/drivers/driver-cloudflare)    | R2, Workers KV, D1 and Email Service, for a site's services    |
| [@torpor/driver-s3](./packages/drivers/driver-s3)                    | S3 and S3-compatible file storage                              |
| [@torpor/driver-postgres](./packages/drivers/driver-postgres)        | Postgres databases (RDS, Supabase, Neon...)                    |
| [@torpor/driver-resend](./packages/drivers/driver-resend)            | Mail sent with Resend                                          |
| [@torpor/embed](./packages/embed)                                    | Renders components authored at run time                        |
| [@torpor/testing](./packages/testing)                                | Renders components in tests, with Testing Library queries      |
| [@torpor/check](./packages/check)                                    | Type checks `.torp` files from the command line (`torp-check`) |
| [@torpor/language-server](./packages/language-server)                | A language server for any LSP editor                           |
| [Torpor for VS Code](./packages/vscode)                              | The VS Code extension                                          |
| [@torpor/prettier](./packages/prettier)                              | A Prettier plugin for `.torp` files                            |
| [@torpor/textmate](./packages/textmate)                              | The TextMate grammar used for highlighting                     |
| [@torpor/shiki](./packages/shiki)                                    | A Shiki highlighter for Torpor code                            |

There are also [benchmarks](./benchmarks) against React, Solid, Vue and
Svelte (and, for the server, Express, Hono, Fastify and Elysia), early
[browser dev tools](./dev-tools), and [examples](./examples).

## A component

```torp
/**
 * Components are functions that are declared in a `.torp` file
 */
export default function Counter($props: { name: string }) {
	// Use the $watch function to declare reactive state
	let $state = $watch({
		count: 0,
		get isEven() {
			return this.count % 2 === 0;
		},
	});

	// Put your HTML markup in a @render section
	@render {
		<h2>Hello, {$props.name}!</h2>

		<button onclick={() => $state.count++}>Increment</button>

		<p class="count">The count is {$state.count}.</p>

		@if ($state.isEven) {
			<p>It is even.</p>
		} else {
			<p>It is odd.</p>
		}
	}

	// Put your CSS styles in a @style section, scoped to the component
	@style {
		.count {
			font-weight: bold;
		}
	}
}
```

See [@torpor/view](./packages/view) for a longer example, and the
[documentation](https://torpor.dev/docs) for everything else.

## Installation

You almost certainly want to use [@torpor/build](./packages/build), Torpor's
full-stack framework, to build a site with Torpor:

```bash
npm init @torpor/build@latest my-project
cd my-project
npm install
npm run dev
```

Otherwise, you can add Torpor's view layer directly to your project, with
[@torpor/vite](./packages/vite) to compile `.torp` files (or
[@torpor/unplugin](./packages/unplugin) for other bundlers):

```bash
npm install @torpor/view
npm install --save-dev @torpor/vite
```

## Editor support

Install the Torpor extension for VS Code from the extensions sidebar or the
[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Torpor.torpor).
It provides syntax highlighting, type checking, auto-completion, hover
information and go to definition for `.torp` files.

For other editors (Neovim, Helix, OpenCode and anything else that speaks the
Language Server Protocol), use
[@torpor/language-server](./packages/language-server). Zed isn't supported
yet.

## Contributing

Torpor is a [pnpm](https://pnpm.io) workspace, so the packages need to be
installed and built from the root first. To run the demo:

```bash
git clone https://github.com/andrewjk/torpor.git
cd torpor
pnpm install
pnpm build
cd examples/demo
pnpm run dev
```

From the root, `pnpm test` runs the tests, `pnpm check` type checks every
package, and `pnpm format` formats everything. See [AGENTS.md](./AGENTS.md)
for code style and commit conventions, and
[docs/COMPARISON.md](./docs/COMPARISON.md) for what Torpor is missing compared
with other frameworks.
