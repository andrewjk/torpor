# torpor/unplugin

An [unplugin](https://github.com/unjs/unplugin) package to compile Torpor
`.torp` components for webpack, Rspack, esbuild, Astro and Nuxt. It wraps
[torpor/vite](../vite), the Vite (and Rollup) plugin, which Vite projects can
use directly.

Sites built with [torpor/build](../build) set this up for you. Use it
directly to add Torpor components to another project.

## Installation

```bash
npm install --save-dev @torpor/unplugin
npm install @torpor/view
```

## Usage

Import the plugin for your bundler from its subpath (`/vite`, `/rollup`,
`/webpack`, `/rspack`, `/esbuild`, `/astro` or `/nuxt`):

```ts
// webpack.config.js
import torpor from "@torpor/unplugin/webpack";

export default {
	plugins: [torpor()],
};
```

Imports of `.torp` files are compiled into components, and their `@style`
sections into scoped CSS. Packages that ship `.torp` files (like
`@torpor/ui`) are compiled too.

## Options

The options, hot reloading and testing setup are the same as
[torpor/vite](../vite)'s.
