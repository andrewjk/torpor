export interface SidebarLink {
	label: string;
	href: string;
}

export interface NavSection {
	/** The label shown for this section in the navigation */
	label: string;
	/** The root path of this section */
	href: string;
	/** The links to show in this section's sidebar (and in the nav drawer) */
	links: ReadonlyArray<SidebarLink>;
}

export const DOC_LINKS: ReadonlyArray<SidebarLink> = [
	{ label: "Overview", href: "/docs" },
	{ label: "Getting Started", href: "/docs/getting-started" },
	{ label: "Components", href: "/docs/components" },
	{ label: "Markup", href: "/docs/markup" },
	{ label: "State", href: "/docs/state" },
	{ label: "Reactivity", href: "/docs/reactivity" },
	{ label: "Binding", href: "/docs/binding" },
	{ label: "Events", href: "/docs/events" },
	{ label: "Slots", href: "/docs/slots" },
	{ label: "Context", href: "/docs/context" },
	{ label: "Async", href: "/docs/async" },
	{ label: "Streams", href: "/docs/streams" },
	{ label: "Workers", href: "/docs/workers" },
	{ label: "Transitions", href: "/docs/transitions" },
	{ label: "Errors", href: "/docs/errors" },
	{ label: "Styles", href: "/docs/styles" },
	{ label: "Special Tags", href: "/docs/special-tags" },
	{ label: "Custom Elements", href: "/docs/custom-elements" },
	{ label: "Testing", href: "/docs/testing" },
	{ label: "Compiler Errors", href: "/docs/compiler-errors" },
	{ label: "Comparisons", href: "/docs/comparisons" },
];

export const UI_LINKS: ReadonlyArray<SidebarLink> = [
	{ label: "Overview", href: "/ui" },
	{ label: "Accordion", href: "/ui/accordion" },
	{ label: "Alert", href: "/ui/alert" },
	{ label: "Breadcrumb", href: "/ui/breadcrumb" },
	{ label: "Calendar", href: "/ui/calendar" },
	{ label: "Carousel", href: "/ui/carousel" },
	{ label: "Charts", href: "/ui/charts" },
	{ label: "ColorPicker", href: "/ui/color-picker" },
	{ label: "CommandPalette", href: "/ui/command-palette" },
	{ label: "ComboBox", href: "/ui/combo-box" },
	{ label: "Contextual", href: "/ui/contextual" },
	{ label: "DatePicker", href: "/ui/date-picker" },
	{ label: "DateRangePicker", href: "/ui/date-range-picker" },
	{ label: "DateTimePicker", href: "/ui/date-time-picker" },
	{ label: "DataGrid", href: "/ui/data-grid" },
	{ label: "Dialog", href: "/ui/dialog" },
	{ label: "Drawer", href: "/ui/drawer" },
	{ label: "FocusGroup", href: "/ui/focus-group" },
	{ label: "Form", href: "/ui/form" },
	{ label: "Image", href: "/ui/image" },
	{ label: "ListBox", href: "/ui/list-box" },
	{ label: "MaskedInput", href: "/ui/masked-input" },
	{ label: "Menu", href: "/ui/menu" },
	{ label: "MenuBar", href: "/ui/menu-bar" },
	{ label: "Meter", href: "/ui/meter" },
	{ label: "Modal", href: "/ui/modal" },
	{ label: "NavMenu", href: "/ui/nav-menu" },
	{ label: "NumberInput", href: "/ui/number-input" },
	{ label: "Notification", href: "/ui/notification" },
	{ label: "Pagination", href: "/ui/pagination" },
	{ label: "PinInput", href: "/ui/pin-input" },
	{ label: "Popover", href: "/ui/popover" },
	{ label: "Progress", href: "/ui/progress" },
	{ label: "Rating", href: "/ui/rating" },
	{ label: "SelectBox", href: "/ui/select-box" },
	{ label: "SegmentedControl", href: "/ui/segmented-control" },
	{ label: "Slider", href: "/ui/slider" },
	{ label: "SortableList", href: "/ui/sortable-list" },
	{ label: "Splitter", href: "/ui/splitter" },
	{ label: "Stepper", href: "/ui/stepper" },
	{ label: "TabGroup", href: "/ui/tab-group" },
	{ label: "TagInput", href: "/ui/tag-input" },
	{ label: "TimePicker", href: "/ui/time-picker" },
	{ label: "ToolBar", href: "/ui/tool-bar" },
	{ label: "Tooltip", href: "/ui/tooltip" },
	{ label: "VirtualList", href: "/ui/virtual-list" },
];

export const BUILD_LINKS: ReadonlyArray<SidebarLink> = [
	{ label: "Overview", href: "/build" },
	{ label: "Site Config", href: "/build/site-config" },
	{ label: "Routing", href: "/build/routing" },
	{ label: "Loading Data", href: "/build/loading-data" },
	{ label: "Actions", href: "/build/actions" },
	{ label: "API Endpoints", href: "/build/api-endpoints" },
	{ label: "Remote Functions", href: "/build/remote-functions" },
	{ label: "Hooks", href: "/build/hooks" },
	{ label: "Middleware", href: "/build/middleware" },
	{ label: "Environment", href: "/build/env" },
	{ label: "Sessions", href: "/build/sessions" },
	{ label: "Services", href: "/build/services" },
	{ label: "Caching", href: "/build/caching" },
	{ label: "Navigation", href: "/build/navigation" },
	{ label: "Prerendering", href: "/build/prerendering" },
	{ label: "Server Pages", href: "/build/server-pages" },
	{ label: "i18n", href: "/build/i18n" },
	{ label: "Security", href: "/build/csp" },
	{ label: "Discovery", href: "/build/discovery" },
];

/** The site sections that have their own pages and sidebars */
export const NAV_SECTIONS: ReadonlyArray<NavSection> = [
	{ label: "Docs", href: "/docs", links: DOC_LINKS },
	{ label: "Components", href: "/ui", links: UI_LINKS },
	{ label: "Build", href: "/build", links: BUILD_LINKS },
];
