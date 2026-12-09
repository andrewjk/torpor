/**
 * The request header a client data request sets.
 *
 * A GET to `<page url>/~server` carrying this header is handled specially:
 * the server runs the folder hooks once against the page's url and returns the
 * server data for the page and all of its layouts in a single JSON response
 * (`{ loads: [...] }`). This mirrors the server render, where hooks run once
 * with the page url and every layout and the page load in the same request --
 * fetching each `~server` separately would run hooks with internal paths like
 * `/_layout`.
 *
 * The response's `loads` array lines up with the page's layouts (root to leaf)
 * followed by the page itself, so the client can merge each layout's cached
 * client data with its fresh server data.
 */
export const DATA_REQUEST_HEADER = "X-Torpor-Data";

/**
 * A JSON array of the layout paths a data request is reusing. Reused layouts
 * keep their already-loaded data, so the server skips their loads (their slot
 * in `loads` is `null`), avoiding redundant work and repeated side effects.
 */
export const DATA_REUSE_HEADER = "X-Torpor-Reuse";

/**
 * Set on a client action request (from `<Form>` or `action`) to the url of the
 * page to refresh afterwards: its path and query, without the base path or
 * locale. When the action succeeds, the server loads that page's server data
 * in the same request and sends it back with the action's result (see
 * `REFRESHED_HEADER`), saving the client a second request. Layouts named in
 * `DATA_REUSE_HEADER` are skipped, as for a data request.
 */
export const REFRESH_HEADER = "X-Torpor-Refresh";

/**
 * Set on a client action or command request to a JSON array of query urls
 * (paths and queries, without the base path) to refresh. When the call
 * succeeds, the server runs those endpoints' `get` handlers in the same
 * request, with their hooks and middleware, and sends their results back with
 * its own (see `REFRESHED_HEADER`).
 */
export const QUERIES_HEADER = "X-Torpor-Queries";

/**
 * Set on an action or command response that carries refreshed data. Its JSON
 * body is `{ form, status, data, queries }`: the call's own JSON body (if
 * any) and status, the page's server data as a data request would return it
 * (`{ loads: [...] }`), and each refreshed query's result by its url. Data
 * that couldn't be sent with the result is left out.
 */
export const REFRESHED_HEADER = "X-Torpor-Refreshed";

/**
 * Set on a client action response to the name of the action that ran (e.g.
 * `"save"`, or `"default"`), which becomes `$page.formAction`.
 */
export const FORM_ACTION_HEADER = "X-Torpor-Form-Action";

/**
 * The path, after the base path, that a batch of client queries (`query` with
 * `batch: true`) is posted to, as a JSON array of their urls.
 */
export const QUERY_BATCH_PATH = "/~queries";

/**
 * Set on a batch of client queries posted to `QUERY_BATCH_PATH`. The server
 * runs each query as a request for it would, and responds with `{ results }`:
 * each query's `status` and JSON body (`data`) by its url, or `raw: true` when
 * the body isn't JSON, for the client to ask for that query itself.
 */
export const QUERY_BATCH_HEADER = "X-Torpor-Batch";

/**
 * Set on a client call (`query`, `command`, `action`, a `<Form>` submit) to
 * the values it sends for the server's middleware (see `fromClient` on
 * `defineMiddleware`, and `clientMiddleware`): URI-encoded JSON.
 */
export const CLIENT_CONTEXT_HEADER = "X-Torpor-Context";

/**
 * Set on the response to a client call to the values the server's middleware
 * send back to the client (see `toClient` on `defineMiddleware`, and
 * `clientMiddleware`): URI-encoded JSON.
 */
export const SERVER_CONTEXT_HEADER = "X-Torpor-Server-Context";
