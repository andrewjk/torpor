/**
 * Renders `<@portal>` on the server: nothing, as its target isn't part of the
 * component's HTML. The client renders the content once it has hydrated.
 */
export default async function serverPortal(): Promise<{ body: string; head: string }> {
	return { body: "", head: "" };
}
