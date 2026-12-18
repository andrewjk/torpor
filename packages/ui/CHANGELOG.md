# @torpor/ui

## 1.7.3

<sub>2026-12-18</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.11.2

## 1.7.2

<sub>2026-12-17</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.11.1

## 1.7.1

<sub>2026-12-15</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.11.0

## 1.7.0

<sub>2026-12-09</sub>

- _(minor)_ Feat: Form shows its pending state ($slot.pending) and its server action's issues on its fields
- _(minor)_ Feat: Form takes queries (from queryRef) whose results come back with its action's
- _(minor)_ Feat: Form refills its data with what the user entered after a failed submit without JavaScript
- _(patch)_ Fix: Input sets its type attribute (it rendered a broken getType() attribute)
- _(patch)_ Fix: publish without source maps or JSDoc in the JS, for smaller installs

## 1.6.0

<sub>2026-12-09</sub>

- _(minor)_ Feat: add <Image>, resized at build time from ?image imports, or by a service with a loader
- _(patch)_ Fix: component prop types keep the types they import, instead of falling back to any

## 1.5.11

<sub>2026-12-08</sub>

- _(patch)_ Updated dependency `@torpor/unplugin` v1.3.0

## 1.5.10

<sub>2026-12-07</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.8.1

## 1.5.9

<sub>2026-12-02</sub>

- _(patch)_ Fix: hold the submit while an async onsubmit runs

## 1.5.8

<sub>2026-12-02</sub>

- _(patch)_ Fix: keep native validation without a schema

## 1.5.7

<sub>2026-12-02</sub>

- _(patch)_ Fix: update radio tab stops as radios register

## 1.5.6

<sub>2026-12-02</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.6.0

## 1.5.5

<sub>2026-12-02</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.5.1

## 1.5.4

<sub>2026-12-02</sub>

- _(patch)_ Fix: make visible optional on popups, which manage it themselves when it is not bound

## 1.5.3

<sub>2026-11-30</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.4.2

## 1.5.2

<sub>2026-11-30</sub>

- _(patch)_ Fix: let item values be numbers, objects, etc.

## 1.5.1

<sub>2026-11-26</sub>

- _(patch)_ Fix: cancel pending menu hover timers
- _(patch)_ Fix: clear pending date picker focus timers
- _(patch)_ Fix: count generated ids per server render

## 1.5.0

<sub>2026-11-23</sub>

- _(minor)_ Feat: add PageUp/PageDown navigation to DataGrid
- _(minor)_ Feat: add row and cell selection to DataGrid
- _(patch)_ Fix: wire aria-rowindex to DataGrid rows
- _(patch)_ Fix: make DataGrid columns reactive

## 1.4.0

<sub>2026-11-19</sub>

- _(minor)_ Fix: move loader exports to @torpor/ui/loader
- _(minor)_ Fix: move ScatterChart onto Chart and drop the legacy axis exports
- _(minor)_ Fix: ColorPicker palette tab stops, arrow keys and accessibility
- _(minor)_ Feat: export drag and drop helpers from @torpor/ui/dnd
- _(minor)_ Feat: add an accessible Tooltip component
- _(minor)_ Feat: add RadioGroup and Radio form components
- _(minor)_ Feat: add ToggleButton and ToggleGroup, rename Toggle to Switch
- _(minor)_ Feat: add a Meter component distinct from Progress
- _(minor)_ Feat: add saturation, hue, alpha and eyedropper controls to ColorPicker
- _(minor)_ Feat: add a SortableList with drag and keyboard reordering
- _(minor)_ Feat: add an inline Alert component
- _(minor)_ Feat: add a PinInput for OTP and PIN codes
- _(minor)_ Feat: add a combined DateTimePicker
- _(minor)_ Feat: add a VirtualList for large fixed-height collections
- _(patch)_ Fix: ColorPicker submits twice in a Field
- _(patch)_ Fix: stale ColorPicker value after hex clear
- _(patch)_ Fix: SelectBox and ComboBox no longer submit twice in a Field
- _(patch)_ Fix: Input type and FileDrop input id update when props change
- _(patch)_ Fix: GridLines renders its id and class, plus doc comment corrections
- _(patch)_ Fix: share one core between Popover and Contextual
- _(patch)_ Fix: share the trigger, overlay and button logic between Modal and Drawer
- _(patch)_ Fix: Form inputs share createFormField instead of duplicating validation
- _(patch)_ Fix: pickers submit through FormValues with uniform field names
- _(patch)_ Fix: SelectBox, ComboBox and ListBox inherit Field and popout values
- _(patch)_ Fix: lowercase popout trigger callbacks and DataGrid onchange
- _(patch)_ Fix: use one disabled check style across components
- _(patch)_ Fix: keep menu orientation props live
- _(patch)_ Fix: remove the deprecated Toggle alias in favour of Switch
- _(patch)_ Fix: point SelectBox and ComboBox Field labels at the trigger

## 1.3.6

<sub>2026-11-11</sub>

- _(patch)_ Fix: abort superseded loader requests

## 1.3.5

<sub>2026-11-11</sub>

- _(patch)_ Fix: ColorPicker hex input commits typed values
- _(patch)_ Fix: batch chart claim writes into one flush
- _(patch)_ Fix: touch taps on controls skip hover popups

## 1.3.4

<sub>2026-11-05</sub>

- _(patch)_ Fix: reposition and clamp resized popovers

## 1.3.3

<sub>2026-11-03</sub>

- _(patch)_ Fix: only refocus popovers that had focus

## 1.3.2

<sub>2026-11-03</sub>

- _(patch)_ Fix: close hover popovers after leaving content
- _(patch)_ Fix: portal popover content to the body

## 1.3.1

<sub>2026-10-30</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.4

## 1.3.0

<sub>2026-10-30</sub>

- _(minor)_ Feat: add ChartArea, ChartPoints and ChartLegend layers plus an AreaChart preset
- _(minor)_ Feat: make the chart series color optional, falling back to the palette
- _(minor)_ Feat: add labels and legend options to PieChart
- _(minor)_ Feat: add stacked columns, bars, lines and areas
- _(patch)_ Fix: chart axis lines stay clear of the marks, with edge ticks and labels kept inside the plot
- _(patch)_ Fix: grouped chart columns are separated by gaps
- _(patch)_ Fix: chart axis titles, tick labels and legends no longer overlap each other
- _(patch)_ Fix: chart lines and areas span the full plot, with the x labels lined up with the points
- _(patch)_ Fix: ChartBars draws every value in a series, not just the first

## 1.2.3

<sub>2026-10-21</sub>

- _(patch)_ Fix: render Option label slot

## 1.2.2

<sub>2026-10-15</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.2.1

## 1.2.1

<sub>2026-10-08</sub>

- _(patch)_ Updated dependency `@torpor/unplugin` v1.2.3

## 1.2.0

<sub>2026-10-08</sub>

- _(minor)_ Feat: add debounceMs prop to ComboBox for debounced loader refetches
- _(minor)_ Feat: expose DataGrid reload-pending state
- _(patch)_ Fix: hoist suppressFocusOpen guard into popout machinery

## 1.1.7

<sub>2026-10-01</sub>

- _(patch)_ Fix: Form validation prevents the native submit synchronously

## 1.1.6

<sub>2026-09-22</sub>

- _(patch)_ Updated dependency `@torpor/unplugin` v1.2.0

## 1.1.5

<sub>2026-09-22</sub>

- _(patch)_
  Fix: form components now apply a changed `name` prop to their input

  `Field` captured its `name` once in the `FieldContext`, and `Input`/`TextArea`/
  `Select`/`File`/`FileDrop`/`CheckBox`/`Toggle` resolved `name` into a plain
  `let` at setup, so changing a field's `name` after mount left the rendered
  input with the old attribute (e.g. a keyed list whose indexes shifted after a
  removal submitted the wrong form keys). The `Field` context name is now a
  getter, and the inputs bind `name` straight from `$props?.name ??
  fieldContext?.name` so the attribute updates reactively.

## 1.1.4

<sub>2026-09-22</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.1.1

## 1.1.3

<sub>2026-09-16</sub>

- _(patch)_
  Fix: package detection for strict exports maps

  `findTorporPackages` skipped packages whose `exports` map has no `.` or
  `./package.json` entry (like `@torpor/ui`): both `require.resolve` calls
  threw `ERR_PACKAGE_PATH_NOT_EXPORTED`, so the package was never excluded
  from dep optimization or added to `ssr.noExternal`. The resolver now falls
  back to the standard node_modules lookup paths, and `@torpor/ui` exports
  its own package.json.

## 1.1.2

<sub>2026-09-16</sub>

- _(patch)_
  Fix: dep optimizer gets a rolldown-shaped plugin

  The dev server's dep optimizer is a rolldown build, but it was given the
  esbuild-shaped plugin from `@torpor/unplugin/esbuild` -- whose `setup(build)`
  hooks rolldown silently ignores -- so `.torp` files in optimized dependencies
  were parsed as plain JavaScript and failed. It now gets the vite/rolldown
  export, which rolldown understands.

  Also declares a `torpor` field in `@torpor/ui`'s package.json so
  `findTorporPackages` detects it: registry installs are then excluded from dep
  optimization (rolldown's optimizer can't bundle the css that compiled
  components emit) and bundled for SSR automatically, without sites having to
  configure `optimizeDeps.exclude`/`ssr.noExternal` themselves. The `torpor`
  field can now be `"torpor": true` as well as a path, for packages that ship
  compiled output and just want to mark themselves as torpor packages.

## 1.1.1

<sub>2026-09-10</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.1.0

## 1.1.0

<sub>2026-09-09</sub>

- _(minor)_
  Feat: split Slider into subcomponents

  The `Slider` is now composed of `SliderRange` (the filled portion) and
  `SliderHandle` (the thumb, carrying `role="slider"` and the keyboard
  interaction), each with its own props and styling. With no children the
  range and handle are still rendered automatically, so existing usage is
  unchanged.

- _(minor)_
  Feat: split Progress into subcomponents

  The `Progress` is now composed of a `ProgressIndicator` (the bar that
  fills the track), with its own props and styling. With no children the
  indicator is still rendered automatically, so existing usage is unchanged.

- _(minor)_
  Feat: split Rating into subcomponents

  The `Rating` is now composed of `RatingStar` components (one radio-button
  star each, with their own props, styling and slot content for custom
  glyphs). With no children the stars are still rendered automatically, so
  existing usage is unchanged.

- _(minor)_
  Feat: split TimePicker into subcomponents

  The `TimePicker` is now composed of `TimePickerPart` components (the hour,
  minute and second spinbutton segments) and a `TimePickerPeriod` (the AM/PM
  toggle in 12-hour mode), each with its own props and styling. With no
  children the segments are still rendered automatically, so existing usage
  is unchanged.

- _(minor)_
  Feat: split TagInput into subcomponents

  The `TagInput` is now composed of `TagInputTag` (one chip each, with their
  own props and styling), `TagInputField` (the text field) and
  `TagInputSuggestions` (the loader-backed suggestion list). With no children
  everything is still rendered automatically, so existing usage is unchanged.

- _(minor)_
  Feat: split CommandPalette into subcomponents

  The `CommandPalette` is now composed of a `CommandPaletteInput` (the search
  field), a `CommandPaletteList` (the filtered listbox) and
  `CommandPaletteItem` rows (label plus shortcut, with slot content for custom
  rows), each with their own props and styling. With no children everything is
  still rendered automatically, so existing usage is unchanged.

- _(minor)_
  Feat: split DataGrid into subcomponents

  The `DataGrid` table is now rendered from `DataGridColumnHeader` (one
  sortable header cell each) and `DataGridCell` (one body cell each, carrying
  the roving tabindex) subcomponents, each with their own props, styling and
  slots. The cell template, sorting, paging, loading and keyboard APIs are
  unchanged.

- _(minor)_
  Feat: split DatePicker into subcomponents

  The `DatePicker` is now composed of a `DatePickerTrigger` (the display
  button, with slot content for custom labels) and a `DatePickerContent`
  (the calendar popout, rendering the selectable calendar by default), each
  with their own props and styling. With no children everything is still
  rendered automatically, so existing usage is unchanged.

- _(minor)_
  Feat: split DateRangePicker into subcomponents

  The `DateRangePicker` is now composed of a `DateRangePickerTrigger` (the
  display button, with slot content for custom labels) and a
  `DateRangePickerContent` (the calendar popout, rendering the range calendar
  by default), each with their own props and styling. With no children
  everything is still rendered automatically, so existing usage is unchanged.

- _(minor)_
  Feat: split ColorPicker into subcomponents

  The `ColorPicker` is now composed of its `ColorPalette` alongside a new
  `ColorPickerInput` (the hex text field, with its own props and styling).
  With no children everything is still rendered automatically, so existing
  usage is unchanged.

- _(patch)_
  Fix: TimePicker segments keep updating after moving between parts

  Stepping a segment with the arrow keys no longer freezes its displayed
  text once another segment has been interacted with. The sync guard now
  tracks uncommitted typing exactly (clearing the buffer on every commit)
  instead of misreading a focused-but-unedited segment as being edited.

## 1.0.2

<sub>2026-09-08</sub>

- _(patch)_ Updated dependency `@torpor/view` v1.0.2

## 1.0.1

<sub>2026-09-08</sub>

- _(patch)_
  Fix: show/hide items on enter transitions (`grow`, `slide`) even
  if they are unattached (e.g. when expanding AccordionItems).
- _(patch)_
  Fix: focus CommandPalette input on show
  Fix: separate ComboBox value and text
  Fix: SelectBox open on first click
  Fix: close DateRangePicker on second date selected
  Fix: Slider dragger appearance
  Fix: same size unicode for rating stars
  Fix: Chart axis theming
  Fix: Carousel appearance

## 1.0.0

<sub>2026-09-03</sub>

- _(major)_ Version 1 is here!
- _(minor)_ !Edit: SelectBox UI component overhaul
- _(minor)_ !Edit: split the Calendar out into components
- _(minor)_
  - New components: ComboBox, SelectBox (overhauled), Tree, CommandPalette, DateRangePicker, DatePicker, Stepper, SegmentedControl, TagInput, NumberInput, Splitter, Carousel, Progress, Rating, DataGrid, FileDrop and chevron icons
  - Type-safe forms with field integration across input components
  - Two-way binding via `Bindable<T>` and `$bind`
  - Calendar split into subcomponents with corrected ARIA structure; pagination now uses a `pages` slot property
  - Removed `as` props; standardized event names, ARIA roles and interaction patterns
- _(patch)_ !Edit: pagination now uses a `pages` slot property
- _(patch)_ Feat: ComboBox UI component
- _(patch)_ Style: standardize some prettier output
- _(patch)_ Fix: suggested Drawer changes and tests
- _(patch)_ Fix: suggested ToolBar changes and tests
- _(patch)_ Fix: suggested Calendar changes and tests
- _(patch)_ Fix: suggested ListBox changes and tests
- _(patch)_ Fix: suggested Breadcrumb changes and tests
- _(patch)_ Feat: UI Tree component
- _(patch)_ Fix: suggested Accordion changes and tests
- _(patch)_ Feat: chevron double left and right icons
- _(patch)_ !Edit: remove `as` UI props
- _(patch)_ Style: remove redundant key names
- _(patch)_ Fix: suggested TabGroup changes and tests
- _(patch)_ Fix: suggested Menu changes and tests

## 0.4.0

### Minor Changes

- 1a776b9: !Edit: move Chart to Charts

### Patch Changes

- b89483c: Feat: UI Pagination component
- 3094eaf: Edit: use a common PopoutContext for all components
- 75903ac: Feat: UI SelectBox component
- 8aa547e: Fix: make context names global symbols
- 2f478fc: Feat: UI MessageSummary component for forms
- 9cae0bb: Fix: allow returning falsy values from popouts
- 8b8dd9b: Fix: stroke for gridlines
- 4b294b1: !Edit: NavMenuPopoutButton => NavMenuPopoutTrigger
- c3c0ea2: Fix: use popout context in dialogs
- 9b93128: Feat: UI ListBox component
- 0067a7a: Feat: UI ToolBar component
- 7d6d519: Fix: multiple selectable Accordions
- 33a8528: Fix: $props may be undefined
- Updated dependencies [1eb56a9]
- Updated dependencies [31b1261]
- Updated dependencies [2be9d75]
- Updated dependencies [efc50a3]
  - @torpor/view@0.4.18

## 0.3.7

### Patch Changes

- 2c4ce30: Feat: basic UI charts
- fba821a: Fix: add required prop for TextArea
- Updated dependencies [8527e96]
- Updated dependencies [6d51161]
  - @torpor/view@0.4.17

## 0.3.6

### Patch Changes

- 802cb4c: Chore: only publish files in the dist folder
- Updated dependencies [802cb4c]
  - @torpor/view@0.4.16

## 0.3.5

### Patch Changes

- 8731a11: Fix: add form action

## 0.3.4

### Patch Changes

- b8d978a: Feat: style property for UI components
- Updated dependencies [aa0c0e2]
  - @torpor/view@0.4.13

## 0.3.3

### Patch Changes

- 2fdad81: Fix: File input add accept, remove value

## 0.3.2

### Patch Changes

- 3f4eef3: Fix: File component name
- dddec65: Feat: Hidden UI form component
- fae47e6: Fix: TextArea should be a textarea
- e9fe640: Fix: get checkbox checked from state value
- 00c4d30: Feat: allow setting input required
- e1a3f46: Fix: string unions don't work in $props
- 14cd367: Fix: valibot uses a different path format

## 0.3.1

### Patch Changes

- b670819: Feat: more UI form components
- Updated dependencies [3cc2168]
- Updated dependencies [13f2afb]
  - @torpor/view@0.4.7

## 0.3.0

### Minor Changes

- 92438fc: !Edit: split Popover into Contextual, Modal and Popover
- 42c6b60: !Fix: transitions

### Patch Changes

- 4f17acb: Fix: handle undefined $props in UI components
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
  - @torpor/unplugin@0.2.1

## 0.2.1

### Patch Changes

- 84f7d87: Fix: prop types
- 34d17f7: Feat: UI Form component and client-side submit
- Updated dependencies [f4716c5]
- Updated dependencies [1253f7a]
- Updated dependencies [6268e00]
- Updated dependencies [f2fb547]
  - @torpor/view@0.3.2

## 0.2.0

### Minor Changes

- 51dbba7: Chore: drop CJS build and go ESM only

### Patch Changes

- e613d99: Feat: create UI component d.ts files
- 55750d4: Feat: UI Notification component
- 94e8f0b: !Refactor: renamed OffScreen to Drawer
- ede55da: Feat: add some basic UI icons
- 7000755: Feat: UI Breadcrumb component
- 2232fae: Feat: UI Menu and MenuBar components
- 5492230: Feat: UI Calendar component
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
  - @torpor/unplugin@0.2.0

## 0.1.7

### Patch Changes

- 995d950: Fix: merge :class and class (making :class obsolete)
- Updated dependencies [c38f914]
- Updated dependencies [995d950]
- Updated dependencies [b716d5c]
- Updated dependencies [014bda0]
  - @torpor/view@0.2.0
  - @torpor/unplugin@0.1.17

## 0.1.6

### Patch Changes

- 586f073: Fix: set disabled properly
- a14a74f: Refactor: remove <div style="display: contents">
- Updated dependencies [1866f30]
- Updated dependencies [a31647f]
- Updated dependencies [951a86f]
- Updated dependencies [6d6fb89]
- Updated dependencies [9c13f0f]
  - @torpor/view@0.1.6

## 0.1.5

### Patch Changes

- Updated dependencies [f390b78]
  - @torpor/view@0.1.5
  - @torpor/unplugin@0.1.16

## 0.1.4

### Patch Changes

- Updated dependencies [daba2ad]
  - @torpor/view@0.1.4
  - @torpor/unplugin@0.1.15

## 0.1.3

### Patch Changes

- Updated dependencies [de51225]
  - @torpor/view@0.1.3
  - @torpor/unplugin@0.1.14

## 0.1.2

### Patch Changes

- Updated dependencies [0e69292]
- Updated dependencies [b69fde1]
  - @torpor/view@0.1.2
  - @torpor/unplugin@0.1.13

## 0.1.1

### Patch Changes

- 4e6a5aa: Break: rename PopoverContentStatic to PopoverContent
- 2d7fae6: Fix: show the first tab content if no value set
- a3a40f6: Fix: Popover issues
- Updated dependencies [f9fd76d]
- Updated dependencies [1ddc240]
- Updated dependencies [7b9dc31]
  - @torpor/view@0.1.1
  - @torpor/unplugin@0.1.12

## 0.1.0

### Minor Changes

- 995513a: Break: specify binding with `&` rather than `:`

### Patch Changes

- cda6804: Fix: move itemStates out of $state
- 80c5461: Feat: id and class props for the Accordion
- cbd07ca: Feat: bind component props with `&name`
- d4a7ecc: Feat: UI Popover component
- b6bf066: Fix: set data-state (open/closed/active/inactive)
- baec4c7: Feat: UI NavMenu component
- 8545f43: Feat: UI Dialog component
- 7cdeaa5: Feat: id and class props for the TabGroup
- Updated dependencies [28a993b]
- Updated dependencies [98602ec]
- Updated dependencies [a49d307]
- Updated dependencies [995513a]
- Updated dependencies [c9a9cf8]
- Updated dependencies [cbd07ca]
- Updated dependencies [f53b184]
- Updated dependencies [215db17]
- Updated dependencies [95e866b]
  - @torpor/unplugin@0.1.11
  - @torpor/view@0.1.0

## 0.0.17

### Patch Changes

- 819a7d8: Feat: UI TabGroup component
- Updated dependencies [fb896c6]
- Updated dependencies [85bccf6]
  - @torpor/view@0.0.14
  - @torpor/unplugin@0.1.10

## 0.0.16

### Patch Changes

- Updated dependencies [ed4a6db]
  - @torpor/view@0.0.13
  - @torpor/unplugin@0.1.9

## 0.0.15

### Patch Changes

- Updated dependencies [ff5f459]
  - @torpor/view@0.0.12
  - @torpor/unplugin@0.1.8

## 0.0.14

### Patch Changes

- Updated dependencies [e4060e6]
  - @torpor/unplugin@0.1.7

## 0.0.13

### Patch Changes

- Updated dependencies [5676a0b]
  - @torpor/unplugin@0.1.6

## 0.0.12

### Patch Changes

- Updated dependencies [78e78b9]
  - @torpor/view@0.0.11
  - @torpor/unplugin@0.1.5

## 0.0.11

### Patch Changes

- Updated dependencies [8852c89]
  - @torpor/unplugin@0.1.4

## 0.0.10

### Patch Changes

- Updated dependencies [3cf6de6]
  - @torpor/view@0.0.10
  - @torpor/unplugin@0.1.3

## 0.0.9

### Patch Changes

- 47c5277: Chore: update dependencies
- Updated dependencies [47c5277]
  - @torpor/unplugin@0.1.2
  - @torpor/view@0.0.9

## 0.0.8

### Patch Changes

- Updated dependencies [a8ead36]
  - @torpor/view@0.0.8
  - @torpor/unplugin@0.1.1

## 0.0.7

### Patch Changes

- Updated dependencies
  - @torpor/unplugin@0.1.0

## 0.0.6

### Patch Changes

- Updated dependencies [b90d729]
  - @torpor/view@0.0.7
  - @torpor/unplugin@0.0.6

## 0.0.5

### Patch Changes

- Updated dependencies [808da4c]
  - @torpor/view@0.0.6
  - @torpor/unplugin@0.0.5

## 0.0.4

### Patch Changes

- Updated dependencies [44cf656]
- Updated dependencies [a278176]
  - @torpor/view@0.0.5
  - @torpor/unplugin@0.0.4

## 0.0.3

### Patch Changes

- Updated dependencies [76dd6ea]
- Updated dependencies [8f0a0a1]
  - @torpor/view@0.0.4
  - @torpor/unplugin@0.0.3

## 0.0.2

### Patch Changes

- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies
- Updated dependencies
  - @torpor/view@0.0.3
  - @torpor/unplugin@0.0.2
