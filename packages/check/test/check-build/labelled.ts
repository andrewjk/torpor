// The shape of `Component<{ label: string }>` from @torpor/view, which isn't
// resolvable from this folder
type Component<P = any> = (
	$parent: ParentNode,
	$anchor: Node | null,
	$props?: P,
	$context?: Record<PropertyKey, any>,
	$slots?: Record<string, any>,
) => void;

const Labelled: Component<{ label: string }> = () => {};

export default Labelled;
