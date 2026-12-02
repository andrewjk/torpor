// The shape of `Component<{ label: string }>` from @torpor/view, which isn't
// resolvable from this folder
type Component<P = any> = (
	$props: P,
	$context: Record<PropertyKey, any> | undefined,
	$slots: Record<string, any> | undefined,
	$parent: ParentNode,
	$anchor: Node | null,
) => void;

const Labelled: Component<{ label: string }> = () => {};

export default Labelled;
