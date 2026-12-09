import defineMiddleware, { type TypedMiddleware } from "../server/defineMiddleware";

export interface RequestIdOptions {
	/** The header it's read from and sent back in (default `X-Request-Id`) */
	header?: string;
	/**
	 * Whether to use an id the request comes with (e.g. from a load
	 * balancer), when it looks like one (default true)
	 */
	trust?: boolean;
	/** Makes a new id (default a random UUID) */
	generate?: () => string;
}

/**
 * Gives each request an id, as `appData.requestId`, and sends it back in
 * a response header, so logs and error reports can be matched up.
 */
export default function requestId(
	options: RequestIdOptions = {},
): TypedMiddleware<{ requestId: string }> {
	const header = options.header ?? "X-Request-Id";
	return defineMiddleware(
		(ev) => {
			const sent = options.trust === false ? null : ev.request.headers.get(header);
			const id =
				sent && /^[\w.:-]{1,200}$/.test(sent)
					? sent
					: (options.generate?.() ?? crypto.randomUUID());
			return { requestId: id };
		},
		(ev) => {
			const response = ev.response;
			const id = ev.appData.requestId as string | undefined;
			if (!response || !id || response.headers.has(header)) return;
			const copy = new Response(response.body, response);
			copy.headers.set(header, id);
			return copy;
		},
	);
}
