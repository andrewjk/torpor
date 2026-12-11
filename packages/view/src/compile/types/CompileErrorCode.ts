/**
 * A stable code for each kind of compiler error or warning. Codes never change
 * meaning once released, so tools can match on them, and each has an entry on
 * the docs site (see `compileErrorUrl`).
 */
type CompileErrorCode =
	// Script and component structure
	| "unexpected_closing_brace"
	| "unbalanced_braces"
	| "multiple_default_exports"
	| "duplicate_section"
	| "error_before_render"
	| "duplicate_compiler_import"
	| "expected_token"
	// Control blocks
	| "unknown_operation"
	| "unexpected_control_token"
	| "removed_await_syntax"
	| "catch_without_try"
	| "duplicate_catch"
	| "loop_variable_assignment"
	// Elements and components
	| "unknown_component"
	| "component_without_self"
	| "unclosed_element"
	| "closed_void_element"
	| "mismatched_close_tag"
	// Attributes and bindings
	| "invalid_shorthand_attribute"
	| "unknown_binding"
	| "binding_without_value"
	| "spread_binding"
	| "spread_attribute_value"
	| "unclosed_template_literal"
	// Warnings
	| "stale_prop_let"
	// Restricted mode
	| "restricted_unsupported"
	| "restricted_syntax"
	| "restricted_unknown_identifier"
	| "restricted_fill_attributes"
	| "slot_fallback_autocloses";

export default CompileErrorCode;
