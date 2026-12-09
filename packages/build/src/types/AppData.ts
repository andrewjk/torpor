/**
 * The data that global middleware (`site.middleware`) and folder hooks
 * (`_hook.server`) put into `appData`, for every request. Declare it by
 * merging into this interface, and `appData` is typed everywhere it's read:
 *
 * ```ts
 * declare module "@torpor/build" {
 * 	interface AppData {
 * 		requestId: string;
 * 		user?: User;
 * 	}
 * }
 * ```
 *
 * What a route's own middleware adds is typed by the route instead (see
 * `defineMiddleware`). Keys that aren't declared are still allowed, as `any`.
 */
// oxlint-disable-next-line no-empty-interface
export default interface AppData {}

/** The type of `appData`, with what the route's middleware adds (`Context`). */
export type AppDataOf<Context extends object = {}> = AppData & Context & Record<string, any>;
