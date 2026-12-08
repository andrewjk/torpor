# torpor/textmate

The TextMate grammar for Torpor `.torp` files, used for syntax highlighting
by the [VS Code extension](../vscode) and [torpor/shiki](../shiki).

## Installation

```bash
npm install @torpor/textmate
```

## Usage

The default export is a list of grammars in the shape Shiki and other
TextMate-based highlighters accept: the Torpor grammar (`source.torp`) and
the TypeScript grammar it embeds.

```ts
import torpor from "@torpor/textmate";
```

The Torpor grammar alone is also available as JSON, for editors that load a
grammar file:

```ts
import grammar from "@torpor/textmate/grammar.json";
```
