/**
 * Renders a component's slot content. The params are the same as a server
 * slot's -- the slot's props (`$slot`) and the context -- followed by where to
 * render.
 */
type SlotRender = (
	$slot: Record<PropertyKey, any> | undefined,
	$context: Record<PropertyKey, any> | undefined,
	$sparent: ParentNode,
	$sanchor: Node | null,
) => void;

export default SlotRender;
