import { ID_COMMENT_PREFIX } from "../render/$id";

const RENDER_IDS: unique symbol = Symbol.for("torp.RenderIds");

/** The ids made by the component that's setting up, or null outside one. */
let current: { counter: { n: number }; ids: string[] } | null = null;

let fallbackCounter = { n: 0 };

/**
 * Returns an id that's unique in the render, for `id`/`for`/`aria-*`
 * attributes. The component writes it into a comment for hydration to read
 * back, so the client gets the same id.
 */
export default function $id(): string {
	if (current === null) {
		throw new Error("$id() must be called while a component sets up");
	}
	const id = `t-s${current.counter.n++}`;
	current.ids.push(id);
	return id;
}

/**
 * Starts collecting a component's `$id()` calls (compiled as `t_ids_begin`,
 * before the component's script). The counter is shared by the whole render
 * through `$context`, which `t_render_context` has stamped.
 */
export function idsBegin(context: Record<PropertyKey, any> | undefined): void {
	current = { counter: context?.[RENDER_IDS] ?? fallbackCounter, ids: [] };
}

/**
 * Stops collecting (compiled as `t_ids_end`, after the component's script)
 * and returns the comments to start the component's HTML with.
 */
export function idsEnd(): string {
	const ids = current?.ids ?? [];
	current = null;
	return ids.map((id) => `<!--${ID_COMMENT_PREFIX}${id}-->`).join("");
}

export { RENDER_IDS };
