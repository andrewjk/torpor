# torpor/shiki

A [Shiki](https://shiki.style) highlighter for showing highlighted Torpor
code, for example on a documentation site. It bundles the Torpor grammar from
[torpor/textmate](../textmate) and the `light-plus` and `dark-plus` themes,
with Shiki's JavaScript regex engine (no WebAssembly).

## Installation

```bash
npm install @torpor/shiki
```

## Usage

```ts
import { codeToHtml } from "@torpor/shiki";

const html = await codeToHtml(source, {
	lang: "torpor",
	themes: { light: "light-plus", dark: "dark-plus" },
});
```

It also exports `createHighlighter`, `codeToHast`, `codeToTokens`,
`codeToTokensBase`, `codeToTokensWithThemes` and `getSingletonHighlighter`,
which work as they do in Shiki.
