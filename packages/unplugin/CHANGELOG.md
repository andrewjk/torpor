# @torpor/unplugin

## 1.4.4

<sub>2026-12-18</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.11.2

## 1.4.3

<sub>2026-12-17</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.11.1

## 1.4.2

<sub>2026-12-15</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.11.0

## 1.4.1

<sub>2026-12-09</sub>

- _(patch)_ Fix: publish without source maps or JSDoc in the JS, for smaller installs

## 1.4.0

<sub>2026-12-09</sub>

- _(minor)_ Feat: tag server components with their source path, so pages can preload lazy components

## 1.3.0

<sub>2026-12-08</sub>

- _(minor)_ Feat: swap edited components in place under Vite's dev server instead of reloading the page
- _(patch)_ Fix: npm install failed in projects that alias vite to the Vite+ core, as @torpor/create-build does

## 1.2.22

<sub>2026-12-07</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.8.1

## 1.2.21

<sub>2026-12-02</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.8.0

## 1.2.20

<sub>2026-12-02</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.7.0

## 1.2.19

<sub>2026-12-02</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.6.0

## 1.2.18

<sub>2026-12-02</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.5.1

## 1.2.17

<sub>2026-12-02</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.5.0

## 1.2.16

<sub>2026-11-30</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.4.2

## 1.2.15

<sub>2026-11-30</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.4.1

## 1.2.14

<sub>2026-11-26</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.4.0

## 1.2.13

<sub>2026-11-23</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.3.3

## 1.2.12

<sub>2026-11-19</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.3.2

## 1.2.11

<sub>2026-11-11</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.3.1

## 1.2.10

<sub>2026-11-11</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.3.0

## 1.2.9

<sub>2026-11-05</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.6

## 1.2.8

<sub>2026-11-03</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.5

## 1.2.7

<sub>2026-10-30</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.4

## 1.2.6

<sub>2026-10-30</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.3

## 1.2.5

<sub>2026-10-21</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.2

## 1.2.4

<sub>2026-10-15</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.1

## 1.2.3

<sub>2026-10-08</sub>

- _(patch)_ Fix: inline @torpor/view for SSR in unplugin

## 1.2.2

<sub>2026-10-08</sub>

- _(patch)_ Fix: re-derive scoped-style CSS from source so a cold module graph serves it instead of 404ing
- _(patch)_ Fix: use the server runtime for shared modules during SSR

## 1.2.1

<sub>2026-10-01</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.1.3

## 1.2.0

<sub>2026-09-22</sub>

- _(minor)_
  Fix: `?client`/`?server` overrides now reach components from torpor packages

  The import-query override added for `test: true` projects only rewrote
  specifiers ending in `.torp`, so `import { Progress } from "@torpor/ui/Progress"`
  (or a `phosphor-torpor` icon) inside a client-compiled component still
  compiled server-side -- and silently rendered nothing when mounted. The
  override is now passed on to bare imports that resolve into packages that
  ship `.torp` files (detected via the package's `torpor` field or its
  exports), and through their plain-JS re-export barrels, so a whole component
  tree mounts correctly regardless of whether it comes from the project or a
  package.

## 1.1.0

<sub>2026-09-22</sub>

- _(minor)_
  Feat: `?client`/`?server` import queries, for SSR and mount tests in one project

  With `test: true`, every `.torp` file in a vitest project was forced to
  compile for the server, so client-side `mount()` tests were impossible in the
  same project (they needed a second vitest project with its own plugin
  instance). Importing a component with a `?client` query -- e.g.
  `import Counter from "./Counter.torp?client"` -- now compiles it for the
  client instead, and the override is passed on to any components it imports,
  so its whole tree mounts correctly. A `?server` query does the reverse.
  `transform` also no longer mutates the plugin's shared options object
  (`dev`, `server`) per request.

## 1.0.5

<sub>2026-09-22</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.1.1

## 1.0.4

<sub>2026-09-10</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.1.0

## 1.0.3

<sub>2026-09-09</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.0.3

## 1.0.2

<sub>2026-09-08</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.0.2

## 1.0.1

<sub>2026-09-08</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.0.1

## 1.0.0

<sub>2026-09-03</sub>

- _(major)_ Version 1 is here!
- _(minor)_ Support for `@torpor/build` mini mode server code, and whitespace is now trimmed by default.

## 0.2.1

### Patch Changes

- 051998b: Feat: very rudimentary dev tools
- Updated dependencies [255aad3]
- Updated dependencies [8b377a2]
- Updated dependencies [450b739]
- Updated dependencies [168dff3]
- Updated dependencies [fc60fe0]
- Updated dependencies [42c6b60]
- Updated dependencies [2818679]
- Updated dependencies [38fd0a5]
- Updated dependencies [3e6f3f7]
- Updated dependencies [051998b]
  - @torpor/view@0.4.0

## 0.2.0

### Minor Changes

- 51dbba7: Chore: drop CJS build and go ESM only
- c2b5c02: Feat: source maps

### Patch Changes

- Updated dependencies [be98b35]
- Updated dependencies [51dbba7]
- Updated dependencies [2298a87]
- Updated dependencies [3a8431a]
- Updated dependencies [eb58d37]
- Updated dependencies [e0637be]
- Updated dependencies [9fcc613]
- Updated dependencies [f5f84e6]
- Updated dependencies [6cc57ff]
- Updated dependencies [c4f9d18]
- Updated dependencies [5598bc9]
- Updated dependencies [18f1ccf]
- Updated dependencies [c2b5c02]
- Updated dependencies [91d1536]
- Updated dependencies [4dc16df]
- Updated dependencies [543b229]
- Updated dependencies [3cf3ae6]
  - @torpor/view@0.3.0

## 0.1.17

### Patch Changes

- Updated dependencies [c38f914]
- Updated dependencies [995d950]
- Updated dependencies [b716d5c]
- Updated dependencies [014bda0]
  - @torpor/view@0.2.0

## 0.1.16

### Patch Changes

- Updated dependencies [f390b78]
  - @torpor/view@0.1.5

## 0.1.15

### Patch Changes

- Updated dependencies [daba2ad]
  - @torpor/view@0.1.4

## 0.1.14

### Patch Changes

- Updated dependencies [de51225]
  - @torpor/view@0.1.3

## 0.1.13

### Patch Changes

- Updated dependencies [0e69292]
- Updated dependencies [b69fde1]
  - @torpor/view@0.1.2

## 0.1.12

### Patch Changes

- Updated dependencies [f9fd76d]
- Updated dependencies [1ddc240]
- Updated dependencies [7b9dc31]
  - @torpor/view@0.1.1

## 0.1.11

### Patch Changes

- 28a993b: Fix: show the file path that has errors in console
- Updated dependencies [98602ec]
- Updated dependencies [a49d307]
- Updated dependencies [995513a]
- Updated dependencies [c9a9cf8]
- Updated dependencies [cbd07ca]
- Updated dependencies [f53b184]
- Updated dependencies [215db17]
- Updated dependencies [95e866b]
  - @torpor/view@0.1.0

## 0.1.10

### Patch Changes

- Updated dependencies [fb896c6]
- Updated dependencies [85bccf6]
  - @torpor/view@0.0.14

## 0.1.9

### Patch Changes

- Updated dependencies [ed4a6db]
  - @torpor/view@0.0.13

## 0.1.8

### Patch Changes

- Updated dependencies [ff5f459]
  - @torpor/view@0.0.12

## 0.1.7

### Patch Changes

- e4060e6: Fix: delegate SSR option to Vite or testing

## 0.1.6

### Patch Changes

- 5676a0b: Fix: greedily apply SSR option

## 0.1.5

### Patch Changes

- Updated dependencies [78e78b9]
  - @torpor/view@0.0.11

## 0.1.4

### Patch Changes

- 8852c89: Chore: fix peers

## 0.1.3

### Patch Changes

- Updated dependencies [3cf6de6]
  - @torpor/view@0.0.10

## 0.1.2

### Patch Changes

- 47c5277: Chore: update dependencies
- Updated dependencies [47c5277]
  - @torpor/view@0.0.9

## 0.1.1

### Patch Changes

- Updated dependencies [a8ead36]
  - @torpor/view@0.0.8

## 0.1.0

### Minor Changes

- Overwrite user options with Vite options

## 0.0.6

### Patch Changes

- Updated dependencies [b90d729]
  - @torpor/view@0.0.7

## 0.0.5

### Patch Changes

- Updated dependencies [808da4c]
  - @torpor/view@0.0.6

## 0.0.4

### Patch Changes

- a278176: Chore: update dependencies
- Updated dependencies [44cf656]
  - @torpor/view@0.0.5

## 0.0.3

### Patch Changes

- Updated dependencies [76dd6ea]
- Updated dependencies [8f0a0a1]
  - @torpor/view@0.0.4

## 0.0.2

### Patch Changes

- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies
  - @torpor/view@0.0.3
