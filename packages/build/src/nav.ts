import makeApi from "./nav/api";
import { afterNavigate, beforeNavigate } from "./nav/lifecycle";
import load from "./nav/load";
import reload from "./nav/reload";
import route from "./nav/route";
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
	makeApi,
	beforeNavigate,
	afterNavigate,
	DATA_REQUEST_HEADER,
	DATA_REUSE_HEADER,
};
export type { ApiMethods, ApiQuery, ApiQueryValue } from "./nav/api";
export type { NavigationFailureDetail, SubmitFailureDetail };
export type {
	default as PageNavigation,
	BeforeNavigation,
	NavigationType,
} from "./types/PageNavigation";
