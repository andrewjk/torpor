import { actionForms } from "./nav/actionForm";
import makeApi from "./nav/api";
import { remote } from "./nav/remote";
import { clientMiddleware, useClientMiddleware } from "./nav/clientMiddleware";
import { afterNavigate, beforeNavigate } from "./nav/lifecycle";
import invalidate from "./nav/invalidate";
import load from "./nav/load";
import localeUrl from "./nav/localeUrl";
import reload from "./nav/reload";
import route from "./nav/route";
import setSearch, { searchString } from "./nav/search";
import type { SubmitFailureDetail } from "./nav/formSubmit";
import type { NavigationFailureDetail } from "./nav/navigationFailure";
import { DATA_REUSE_HEADER, DATA_REQUEST_HEADER } from "./dataRequest";

declare global {
	interface WindowEventMap {
		"torpor:navigation-failed": CustomEvent<NavigationFailureDetail>;
		"torpor:submit-failed": CustomEvent<SubmitFailureDetail>;
	}
}

export {
	load,
	reload,
	route,
	localeUrl,
	setSearch,
	searchString,
	invalidate,
	makeApi,
	actionForms,
	remote,
	clientMiddleware,
	useClientMiddleware,
	beforeNavigate,
	afterNavigate,
	DATA_REQUEST_HEADER,
	DATA_REUSE_HEADER,
};
export type { ApiMethods, ApiQuery, ApiQueryValue } from "./nav/api";
export type { NavigationFailureDetail, SubmitFailureDetail };
export type { InvalidateMatch } from "./nav/invalidate";
export type {
	Remote,
	RemoteActions,
	RemoteGetOptions,
	RemoteQueries,
	RemoteQueryOptions,
} from "./nav/remote";
export type {
	ActionFieldName,
	ActionFormRef,
	ActionFormResult,
	ActionForms,
	ActionName,
} from "./nav/actionForm";
export type {
	ClientCall,
	ClientCallKind,
	ClientContextOf,
	ClientMiddleware,
	ServerContextOf,
} from "./nav/clientMiddleware";
export type {
	ActionCalls,
	ActionFailure,
	ActionFormValue,
	ActionOptions,
	ActionResult,
	CallContext,
	CommandCalls,
	CommandMethod,
	CommandOptions,
	EndpointRoute,
	OverrideOptions,
	PendingCaller,
	QueryData,
	QueryOptions,
	QueryOverride,
	QueryRef,
} from "./nav/serverCalls";
export type { LoadOptions } from "./nav/load";
export type { SetSearchOptions } from "./nav/search";
export type {
	default as PageNavigation,
	BeforeNavigation,
	NavigationType,
} from "./types/PageNavigation";
