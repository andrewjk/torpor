import { defineConfig, type UserConfig } from "vite-plus";
import { packOptions } from "../../packOptions.ts";

const components = [
	"Accordion",
	"Alert",
	"Breadcrumb",
	"Calendar",
	"Carousel",
	"Charts",
	"ColorPicker",
	"ComboBox",
	"CommandPalette",
	"Contextual",
	"DataGrid",
	"DatePicker",
	"DateRangePicker",
	"DateTimePicker",
	"Dialog",
	"Disclosure",
	"Drawer",
	"dnd",
	"FocusGroup",
	"Form",
	"Image",
	"ListBox",
	"MaskedInput",
	"Menu",
	"MenuBar",
	"Meter",
	"Modal",
	"NavMenu",
	"NumberInput",
	"Notification",
	"Pagination",
	"PinInput",
	"Progress",
	"Popover",
	"Rating",
	"SelectBox",
	"SegmentedControl",
	"Slider",
	"SortableList",
	"Splitter",
	"Stepper",
	"TabGroup",
	"TagInput",
	"TimePicker",
	"Tree",
	"VirtualList",
	"ToolBar",
	"Tooltip",
	"icons",
	"loader",
	"motion",
];

/**
 * `.torp` component files are copied to the output folder as-is, and their
 * imports are kept external so that consumers compile them with
 * @torpor/vite
 */
export default defineConfig({
	pack: {
		...packOptions,
		entry: {
			...Object.fromEntries(components.map((c) => [`${c}/index`, `src/${c}/index.ts`])),
			// The Vite plugin for `?image` imports, which runs in Node
			"vite/index": "src/vite/index.ts",
		},
		format: "esm",
		platform: "neutral",
		exports: false,
		dts: { ...packOptions.dts, entry: ["src/motion/index.ts", "src/vite/index.ts"] },
		deps: { neverBundle: [/\.torp$/, /^node:/, "sharp", "vite"] },
		copy: [
			{ from: [...components, "utils"].map((c) => `src/${c}/**/*.torp`), flatten: false },
			{ from: "src/Image/env.d.ts", to: "dist/Image" },
		],
		onSuccess: "tsx scripts/postbuild.ts",
	},
}) satisfies UserConfig as UserConfig;
