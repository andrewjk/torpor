/**
 * How a custom element converts a prop's attribute to its value: `String`
 * (the default), `Number`, `Boolean` (set when the attribute is present and
 * isn't "false"), `Object` or `Array` (parsed as JSON), or a function that
 * takes the attribute's text.
 */
type CustomElementPropType =
	| StringConstructor
	| NumberConstructor
	| BooleanConstructor
	| ObjectConstructor
	| ArrayConstructor
	| ((value: string) => unknown);

export default CustomElementPropType;
