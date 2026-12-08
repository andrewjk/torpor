# torpor/ui

Accessible, unstyled components for use in your Torpor front-end.

Each component is exported as a separate subpath (e.g.
`@torpor/ui/Accordion`) and is bundled with sensible behavior and ARIA
attributes, while styling is left up to you.

## Installation

```bash
npm install @torpor/ui
```

## Usage

```torp
import {
	Accordion,
	AccordionContent,
	AccordionHeader,
	AccordionItem,
	AccordionTrigger,
} from "@torpor/ui/Accordion";

export default function Faq() {
	@render {
		<Accordion>
			<AccordionItem>
				<AccordionHeader>
					<AccordionTrigger>Header 1</AccordionTrigger>
				</AccordionHeader>
				<AccordionContent>Content 1</AccordionContent>
			</AccordionItem>
		</Accordion>
	}
}
```

## Components

- Accordion
- Alert
- Breadcrumb
- Calendar
- Carousel
- Charts
- ColorPicker
- ComboBox
- CommandPalette
- Contextual
- DataGrid
- DatePicker
- DateRangePicker
- DateTimePicker
- Dialog
- Disclosure
- Drawer
- FocusGroup
- Form
- Image
- ListBox
- MaskedInput
- Menu
- MenuBar
- Meter
- Modal
- NavMenu
- Notification
- NumberInput
- Pagination
- PinInput
- Popover
- Progress
- Rating
- SegmentedControl
- SelectBox
- Slider
- SortableList
- Splitter
- Stepper
- TabGroup
- TagInput
- TimePicker
- ToolBar
- Tooltip
- Tree
- VirtualList

See the [documentation](https://torpor.dev/ui) for each component's parts,
props and examples.

## Utilities

- `@torpor/ui/motion`: transition helpers for the `transition` /
  `transition-in` / `transition-out` attributes (see [torpor/view](../view)):
  `fade`, `grow` and `slide`, plus `measure`, which measures an element before
  it's added to the DOM (used by `grow` and `slide`)
- `@torpor/ui/dnd`: drag and drop helpers: `draggable` and `dropTarget` for
  elements, and `moveItem` / `moveToSlot` to reorder a list from the result
- `@torpor/ui/loader`: the contract for loading items from the network, used
  by DataGrid, Tree, TagInput, ListBox, ComboBox and SelectBox
  (`createItemLoader`)
- `@torpor/ui/icons`: the small set of icons the components use (arrows,
  menus and the like)
