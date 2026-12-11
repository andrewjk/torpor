import t_animate from "./render/addAnimation";
import t_animate_move from "./render/animateMove";
import t_event from "./render/addEvent";
import t_add_element from "./render/addElement";
import t_add_fragment from "./render/addFragment";
import { t_hmr_apply, t_hmr_script_end, t_hmr_wrap } from "./render/hmr";
import t_portal from "./render/portal";
import t_apply_props from "./render/applyProps";
import t_spread from "./render/spreadAttributes";
import t_spread_props from "./render/spreadProps";
import t_class from "./render/buildClasses";
import t_style from "./render/buildStyles";
import clearLayoutSlot from "./render/clearLayoutSlot";
import fillLayoutSlot from "./render/fillLayoutSlot";
import t_fmt from "./render/formatText";
import t_first_inside from "./render/firstInsideNode";
import t_fragment from "./render/getFragment";
import t_fragment_el from "./render/getElementFragment";
import defineCustomElement from "./render/defineCustomElement";
import hydrate, { hydrateBetween } from "./render/hydrate";
import lazy from "./render/lazy";
import serverHtml, { type ServerHtmlMounted } from "./render/serverHtml";
import mount from "./render/mount";
import unmount from "./render/unmount";
import t_list_item from "./render/newListItem";
import t_region from "./render/newRegion";
import t_anchor from "./render/nodeAnchor";
import t_child from "./render/nodeChild";
import t_next from "./render/nodeNext";
import t_root_el from "./render/nodeRootElement";
import t_root from "./render/nodeRoot";
import t_skip from "./render/nodeSkip";
import t_pop_region from "./render/popRegion";
import t_push_region from "./render/pushRegion";
import t_rerun_region_effects from "./render/rerunRegionEffects";
import t_restore_hydration from "./render/restoreHydration";
import t_run_control from "./render/runControl";
import t_run_branch from "./render/runControlBranch";
import t_run_list from "./render/runList";
import t_run_await from "./render/runAwait";
import t_run_try from "./render/runTry";
import t_save_hydration from "./render/saveHydration";
import t_head_element from "./render/headElement";
import t_attribute from "./render/setAttribute";
import t_dynamic from "./render/setDynamicElement";
import { setUrlRewriter, type UrlRewriter } from "./render/urlAttributes";
import fromElement from "./stream/fromElement";
import fromServer from "./stream/fromServer";
import fromWebSocket from "./stream/fromWebSocket";
import type Animation from "./types/Animation";
import type Bindable from "./types/Bindable";
import type ClassValue from "./types/ClassValue";
import type Component from "./types/Component";
import type CustomElementOptions from "./types/CustomElementOptions";
import type CustomElementPropType from "./types/CustomElementPropType";
import type LazyComponent from "./types/LazyComponent";
import type LazyOptions from "./types/LazyOptions";
import type ListItem from "./types/ListItem";
import type ListItemSpec from "./types/ListItemSpec";
import type SlotRender from "./types/SlotRender";
import type StreamSource from "./types/StreamSource";
import type StyleValue from "./types/StyleValue";
import $id from "./render/$id";
import $batch from "./watch/$batch";
import $async from "./watch/$async";
import $bind from "./watch/$bind";
import $cache from "./watch/$cache";
import $onmount from "./watch/$onmount";
import $peek from "./watch/$peek";
import $pending from "./watch/$pending";
import $rest from "./watch/$rest";
import $refresh from "./watch/$refresh";
import $run from "./watch/$run";
import $stream from "./watch/$stream";
import $raw from "./watch/$raw";
import $unwrap from "./watch/$unwrap";
import $watch from "./watch/$watch";

// Mount and hydrate
export { mount, hydrate, hydrateBetween, unmount, fillLayoutSlot, clearLayoutSlot };

// Custom elements
export { defineCustomElement };

// Code splitting
export { lazy };

// For host frameworks (e.g. @torpor/build's base path and server pages)
export { setUrlRewriter, serverHtml };
export type { ServerHtmlMounted };

/**
 * Whether this is the server runtime: `false` here, `true` from
 * `@torpor/view/ssr`, which the server build resolves `@torpor/view` to. For
 * shared `.ts` helpers that need to know where they're running.
 */
export const isServer: boolean = false;

// Functions for the user that can be called from components
export {
	$watch,
	$bind,
	$cache,
	$async,
	$pending,
	$refresh,
	$rest,
	$run,
	$onmount,
	$stream,
	$unwrap,
	$raw,
	$peek,
	$batch,
	$id,
	fromElement,
	fromServer,
	fromWebSocket,
};

// Functions for use within generated code
export {
	t_animate,
	t_animate_move,
	t_event,
	t_add_element,
	t_add_fragment,
	t_hmr_apply,
	t_hmr_script_end,
	t_hmr_wrap,
	t_portal,
	t_apply_props,
	t_spread,
	t_spread_props,
	t_fmt,
	t_class,
	t_fragment,
	t_fragment_el,
	t_style,
	t_region,
	t_anchor,
	t_first_inside,
	t_child,
	t_next,
	t_root,
	t_root_el,
	t_skip,
	t_pop_region,
	t_push_region,
	t_rerun_region_effects,
	t_run_control,
	t_run_branch,
	t_list_item,
	t_run_list,
	t_run_await,
	t_run_try,
	t_save_hydration,
	t_restore_hydration,
	t_head_element,
	t_attribute,
	t_dynamic,
};

export type {
	Component,
	CustomElementOptions,
	CustomElementPropType,
	LazyComponent,
	LazyOptions,
	SlotRender,
	ListItem,
	ListItemSpec,
	Animation,
	ClassValue,
	StyleValue,
	Bindable,
	StreamSource,
	UrlRewriter,
};
