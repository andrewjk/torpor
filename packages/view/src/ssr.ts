import t_attr from "./render/formatAttributeText";
import t_attr_if from "./ssr/buildAttribute";
import t_fmt from "./ssr/formatText";
import t_fmt_raw from "./render/formatText";
import t_class from "./ssr/buildClasses";
import t_style from "./ssr/buildStyles";
import t_slot_guard from "./ssr/slotGuard";
import t_spread from "./ssr/spreadAttributes";
import {
	AUTO_CLOSEABLE,
	autoCloseMessage,
	closesAncestor,
	firstElementTag,
} from "./compile/utils/slotAutoClose";
import $async from "./ssr/$serverAsync";
import $batch from "./ssr/$serverBatch";
import $bind from "./ssr/$serverBind";
import $cache from "./ssr/$serverCache";
import $id, { idsBegin, idsEnd } from "./ssr/$serverId";
import $onmount from "./ssr/$serverOnmount";
import $peek from "./ssr/$serverPeek";
import $pending from "./ssr/$serverPending";
import $rest from "./watch/$rest";
import $refresh from "./ssr/$serverRefresh";
import $run from "./ssr/$serverRun";
import $stream from "./ssr/$serverStream";
import $raw from "./ssr/$serverRaw";
import t_portal from "./ssr/serverPortal";
import $unwrap from "./ssr/$serverUnwrap";
import $watch from "./ssr/$serverWatch";
import defineCustomElement from "./ssr/serverDefineCustomElement";
import lazy from "./ssr/serverLazy";
import runServerAwait from "./ssr/runServerAwait";
import { renderContext } from "./ssr/renderContext";
import { serverFlush } from "./ssr/serverSentinels";
import { currentServerAwait, setServerAwait } from "./ssr/serverAwaitState";
import fromElement from "./stream/fromElement";
import fromServer from "./stream/fromServer";
import fromWebSocket from "./stream/fromWebSocket";
import type AsyncOptions from "./types/AsyncOptions";
import type ServerComponent from "./types/ServerComponent";
import type ServerSlotRender from "./types/ServerSlotRender";
import type StreamSource from "./types/StreamSource";

export {
	$watch,
	$bind,
	$cache,
	$run,
	$onmount,
	$stream,
	$unwrap,
	$raw,
	$peek,
	$batch,
	$async,
	$pending,
	$refresh,
	$rest,
	$id,
	idsBegin as t_ids_begin,
	idsEnd as t_ids_end,
	serverFlush as t_server_flush,
	runServerAwait as t_await_server,
	currentServerAwait as t_await_get,
	setServerAwait as t_await_set,
	t_portal,
	renderContext as t_render_context,
	fromElement,
	fromServer,
	fromWebSocket,
	defineCustomElement,
	lazy,
	t_fmt,
	t_fmt_raw,
	t_attr,
	t_attr_if,
	t_class,
	t_style,
	t_slot_guard,
	t_spread,
	closesAncestor,
	firstElementTag,
	autoCloseMessage,
	AUTO_CLOSEABLE,
};

/**
 * Whether this is the server runtime: `true` here, `false` from the client
 * `@torpor/view`. For shared `.ts` helpers that need to know where they're
 * running.
 */
export const isServer: boolean = true;

// Client-only exports, stubbed so client-compiled code (or shared helpers that
// import the main entry) resolves in a server bundle and fails loudly if
// actually invoked
export {
	mount,
	hydrate,
	hydrateBetween,
	serverHtml,
	unmount,
	fillLayoutSlot,
	clearLayoutSlot,
	t_add_element,
	t_add_fragment,
	t_anchor,
	t_animate,
	t_animate_move,
	t_apply_props,
	t_attribute,
	t_child,
	t_dynamic,
	t_event,
	t_first_inside,
	t_fragment,
	t_fragment_el,
	t_head_element,
	t_list_item,
	t_next,
	t_pop_region,
	t_push_region,
	t_region,
	t_rerun_region_effects,
	t_restore_hydration,
	t_root,
	t_root_el,
	t_run_await,
	t_run_branch,
	t_run_control,
	t_run_list,
	t_run_try,
	t_save_hydration,
	t_skip,
	t_spread_props,
} from "./ssr/unavailable";

export type { AsyncOptions, ServerComponent, ServerSlotRender, StreamSource };
