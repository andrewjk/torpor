import type { RouteParamsOf } from "./ParseRouteParams";
import type { FormDataRecord, QueryRecord } from "./ServerLoadEvent";
import type ServerLoadEvent from "./ServerLoadEvent";

type ServerRequest<
	Route extends string | undefined = undefined,
	Body = unknown,
	FormBody = FormDataRecord,
	QueryBody = QueryRecord,
	Params = RouteParamsOf<Route>,
	Context extends object = {},
> = (
	event: ServerLoadEvent<Route, Body, FormBody, QueryBody, Params, Context>,
) => Response | undefined | void | Promise<Response | undefined | void>;

export default ServerRequest;
