/**
 * The message for each compiler error and warning, by code. The codes never
 * change meaning once released, and each has an entry on the docs site (see
 * `compileErrorUrl`). Messages take the details that vary as arguments, so a
 * translated set could replace this one without changing where errors are
 * reported.
 */
const errorMessages = {
	// Script and component structure
	unexpected_closing_brace: (): string => "Unexpected closing brace",
	unbalanced_braces: (count: number): string =>
		`Unbalanced braces: missing ${count} closing brace${count === 1 ? "" : "s"}`,
	multiple_default_exports: (): string => "Multiple default exports",
	duplicate_section: (section: string): string => `Multiple ${section} sections`,
	error_before_render: (): string => "@error must come after @render",
	duplicate_compiler_import: (name: string, isType: boolean): string =>
		isType
			? `Torpor's compiled code imports \`${name}\` itself, so importing it here declares it twice. Import it under another name, like \`type ${name} as My${name}\`.`
			: `Torpor imports \`${name}\` into compiled components wherever it's used, so importing it here declares it twice. Remove it from this import.`,
	expected_token: (expected?: string): string =>
		expected !== undefined ? `Expected ${expected}` : "Expected token",

	// Control blocks
	unknown_operation: (operation: string, inText: boolean): string =>
		inText
			? `Unknown operation: ${operation}. A literal '@' in text must be escaped as '&#64;'`
			: `Unknown operation: ${operation}`,
	unexpected_control_token: (char: string): string => `Unexpected token in control block: ${char}`,
	removed_await_syntax: (): string =>
		"old `@await (expr) { … } then (…) { … }` syntax is removed — use `@await { … } with { … }` with `$async` getters",
	catch_without_try: (): string => "`@catch` must follow a `@try` block",
	duplicate_catch: (): string => "`@try` cannot have more than one `@catch` block",
	loop_variable_assignment: (name: string): string =>
		`Cannot assign to loop variable "${name}": a @for loop variable is read-only. ` +
		`Assign to a property of the item (\`${name}.foo = …\`) instead, or mutate ` +
		`the source collection directly.`,

	// Elements and components
	unknown_component: (tagName: string): string =>
		`Unknown component or element: ${tagName}. Import it or define it in this file.`,
	component_without_self: (): string => "@component element must have a self attribute",
	unclosed_element: (tagName: string): string =>
		tagName ? `Unclosed non-void element: ${tagName}` : "Unclosed fragment",
	closed_void_element: (tagName: string): string => `Closed void element: ${tagName}`,
	mismatched_close_tag: (tagName: string, expected?: string): string =>
		expected !== undefined
			? `Non-matching close tag: ${tagName} (expected ${expected})`
			: `Non-matching close tag: ${tagName}`,

	// Attributes and bindings
	invalid_shorthand_attribute: (value: string): string =>
		`A shorthand attribute must be a name or a property read (e.g. \`{width}\` or \`{$state.width}\`), not \`${value}\`. Use \`name={...}\` for other values`,
	unknown_binding: (tagName: string, name: string, supported: string[]): string =>
		`Unknown binding on <${tagName}>: ${name}. Elements support ${supported.join(", ")}`,
	binding_without_value: (name: string): string =>
		`A binding needs a value e.g. \`${name}={$state.${name.substring(1)}}\` or \`&{$state.${name.substring(1)}}\``,
	spread_binding: (): string => "A binding can't be a spread",
	spread_attribute_value: (): string => "A spread can't be an attribute's value",
	unclosed_template_literal: (): string => "Unclosed template literal in attribute",

	// Warnings
	stale_prop_let: (name: string): string =>
		`'${name}' is a plain let initialized from $props. Its value is captured ` +
		`once at setup, so template expressions reading it won't update when ` +
		`the component's props change (keyed lists keep components alive and ` +
		`update props in place). Use a getter or $cache if it should stay live.`,

	// Restricted mode
	restricted_unsupported: (feature: string, hint?: string): string =>
		`${feature} can't be used in restricted mode${hint !== undefined ? `; ${hint}` : ""}.`,
	/** The detail comes from the restricted expression parser, or a statement check */
	restricted_syntax: (detail: string): string => detail,
	restricted_unknown_identifier: (name: string, where: string, available: string[]): string =>
		`Unknown identifier "${name}" in ${where}. Available: ${available.join(", ") || "(none)"}.`,
	restricted_fill_attributes: (): string =>
		`Unexpected attributes on <fill>. Slot props are read as $slot.<name> inside the fill; only "name" is allowed here.`,
	slot_fallback_autocloses: (tagName: string, ancestor: string, explanation: string): string =>
		`Slot fallback starts with <${tagName}>, which auto-closes the enclosing <${ancestor}>: ${explanation}`,

	// Embeds (@torpor/embed)
	/** The detail comes from the embed's checks of its source, manifest or scope */
	embed_invalid: (detail: string): string => detail,
};

export default errorMessages;
