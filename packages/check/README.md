# torpor/check

A command line tool that checks Torpor files for errors.

## Features

- checks for build errors (e.g. unclosed tags)
- checks for script and type errors

## Installation

```bash
npm install --save-dev @torpor/check
```

## Usage

```
torp-check [path]
```

Checks all Torpor files in the given folder (or a single file), and prints any
errors found. If no path is given, the current folder is checked.

The project's own TypeScript is used when it provides the compiler API;
otherwise (e.g. the TypeScript 7 native package, which doesn't expose the
compiler enums) the TypeScript bundled with this package is used. In a Build
project, `tb --check` runs the same check without invoking `torp-check` directly.

### Publishing components

```
torp-check --emit <src> <out>
```

Prepares the `.torp` components in `src` for a package, after your bundler
(e.g. `vp pack`) has built the package's `.ts` modules into `out`. Consumers
compile the components with `@torpor/unplugin`, so each one is copied as it
is, except that relative `.ts` imports become `.js` to match the built
modules. Beside each goes a `Name.d.torp.ts` declaration, which TypeScript
uses for imports of `./Name.torp` when `allowArbitraryExtensions` is set, so
consumers' `torp-check` checks the props they pass. Run it after the bundler,
e.g. `"build": "vp pack && torp-check --emit src dist"`.
