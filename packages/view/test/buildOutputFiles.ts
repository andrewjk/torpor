import fg from "fast-glob";
import crypto from "node:crypto";
import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import build from "../src/compile/build";
import buildType from "../src/compile/buildType";
import parse from "../src/compile/parse";

export default async function buildOutputFiles(componentPath: string): Promise<void> {
	//console.log("Building test output files", componentPath);
	const files = await fg("**/*.torp", {
		absolute: true,
		cwd: path.resolve(path.dirname(componentPath)),
	});
	await Promise.all(files.sort().map((f) => buildFiles(f)));
	//console.log("Done\n");
}

export async function buildFiles(file: string): Promise<Record<string, string>> {
	//console.log(`Building files for ${file.substring(path.resolve("./test").length)}`);

	const source = await fs.readFile(file, "utf8");
	return buildFiles2(file, source);
}

export async function buildFiles2(file: string, source: string): Promise<Record<string, string>> {
	const parsed = parse(source);
	const result: Record<string, string> = {};
	if (parsed.ok && parsed.template) {
		let serverCode = formatCode(build(parsed.template, { server: true }).code, "server");
		let clientCode = formatCode(build(parsed.template).code, "client");
		//let clientMap = formatMap(source, build(parsed.template, { mapped: true }));
		let typesCode = formatCode(buildType(parsed.template), "types");
		result.client = await maybeWriteFile(file, clientCode, "client");
		result.server = await maybeWriteFile(file, serverCode, "server");
		//await maybeWriteFile(file, clientMap, "map");
		result.types = await maybeWriteFile(file, typesCode, "types");
	} else {
		// Just log the message and continue with output/testing
		console.log("PARSE FAILED for " + file);
		console.log(parsed.errors.map((e) => e.message).join("\n"));
	}
	return result;
}

async function maybeWriteFile(file: string, code: string, suffix: string): Promise<string> {
	//const hash = await hashFileContents(code);
	const hash = hashFileCode(code);

	// Cache key: a content-hashed file in /temp/. We must NOT delete sibling
	// hash files here — a single test file can compile several distinct
	// components that share the same derived name (e.g. several inline sources
	// in one .test.ts), and evicting siblings would throw out their caches and
	// force a rebuild on every run.
	const tempFile = file
		.replace("/components/", "/components/temp/")
		.replace(".torp", `-${suffix}-${hash}.ts`);
	if (!existsSync(tempFile)) {
		console.log(`Building files for ${file}`);

		const tempDir = path.dirname(tempFile);
		if (!existsSync(tempDir)) {
			await fs.mkdir(tempDir, { recursive: true });
		}

		// Create the hashed cache file
		await fs.writeFile(tempFile, code);
	}

	// Create the importable output file. Check it even when the temp cache is
	// warm — a compiler change after a test run can leave the committed output
	// file one revision behind the hashed cache files.
	const outputFile = file
		.replace("/components/", "/components/output/")
		.replace(".torp", `-${suffix}.ts`);
	if (!existsSync(path.dirname(outputFile))) {
		await fs.mkdir(path.dirname(outputFile), { recursive: true });
	}
	if (!existsSync(outputFile) || (await fs.readFile(outputFile, "utf8")) !== code) {
		await fs.writeFile(outputFile, code);
	}

	return tempFile;
}

function hashFileCode(code: string) {
	return crypto.createHash("sha1").update(code).digest("hex");
}

function formatCode(code: string, suffix: string): string {
	// Replace imports from the built @torpor/view to the source code, so that
	// a) we don't have to build @torpor/view before testing, and
	// b) we have access to the same global context object in test and component code
	for (let imp in importsMap) {
		code = code.replace(imp, importsMap[imp]);
	}

	// Replace component imports with JS imports
	// HACK: Reference from `../output/` as it will work in both the hashed files
	// (in `/temp`) and non-hashed files (in `/output`)
	code = code.replaceAll(
		/import (.+?) from ['"](.+?).torp['"]/g,
		`import $1 from "../output/$2-${suffix}"`,
	);

	return code;
}

/*
function formatMap(source: string, result: BuildResult) {
	let code = "";

	for (let mapped of result.map) {
		let from = source.substring(mapped.source.start, mapped.source.end);
		let to = result.code.substring(mapped.compiled.start, mapped.compiled.end);
		if (from !== to) {
			code += from + "\n";
			code += ".\n";
			code += to + "\n";
			code += "-----\n";
		}
	}

	return code;
}
*/

// HACK: We could probably be smarter about this
const importsMap: Record<string, string> = {
	'import { $watch } from "@torpor/view";': 'import $watch from "../../../../src/watch/$watch";',
	'import { $cache } from "@torpor/view";': 'import $cache from "../../../../src/watch/$cache";',
	'import { $async } from "@torpor/view";': 'import $async from "../../../../src/watch/$async";',
	'import { $pending } from "@torpor/view";':
		'import $pending from "../../../../src/watch/$pending";',
	'import { $refresh } from "@torpor/view";':
		'import $refresh from "../../../../src/watch/$refresh";',
	'import { $bind } from "@torpor/view";': 'import $bind from "../../../../src/watch/$bind";',
	'import { $stream } from "@torpor/view";': 'import $stream from "../../../../src/watch/$stream";',
	'import { fromElement } from "@torpor/view";':
		'import fromElement from "../../../../src/stream/fromElement";',
	'import { fromServer } from "@torpor/view";':
		'import fromServer from "../../../../src/stream/fromServer";',
	'import { $run } from "@torpor/view";': 'import $run from "../../../../src/watch/$run";',
	'import { $onmount } from "@torpor/view";':
		'import $onmount from "../../../../src/watch/$onmount";',
	'import { t_run_await } from "@torpor/view";':
		'import t_run_await from "../../../../src/render/runAwait";',
	'import { $unwrap } from "@torpor/view";': 'import $unwrap from "../../../../src/watch/$unwrap";',
	'import { $raw } from "@torpor/view";': 'import $raw from "../../../../src/watch/$raw";',
	'import { $peek } from "@torpor/view";': 'import $peek from "../../../../src/watch/$peek";',
	'import { t_spread } from "@torpor/view";':
		'import t_spread from "../../../../src/render/spreadAttributes";',
	'import { t_spread_props } from "@torpor/view";':
		'import t_spread_props from "../../../../src/render/spreadProps";',
	'import { $rest } from "@torpor/view";': 'import $rest from "../../../../src/watch/$rest";',
	'import { $id } from "@torpor/view";': 'import $id from "../../../../src/render/$id";',
	'import { $batch } from "@torpor/view";': 'import $batch from "../../../../src/watch/$batch";',
	'import { t_region } from "@torpor/view";':
		'import t_region from "../../../../src/render/newRegion";',
	'import { t_push_region } from "@torpor/view";':
		'import t_push_region from "../../../../src/render/pushRegion";',
	'import { t_pop_region } from "@torpor/view";':
		'import t_pop_region from "../../../../src/render/popRegion";',
	'import { t_rerun_region_effects } from "@torpor/view";':
		'import t_rerun_region_effects from "../../../../src/render/rerunRegionEffects";',
	'import { t_run_control } from "@torpor/view";':
		'import t_run_control from "../../../../src/render/runControl";',
	'import { t_run_try } from "@torpor/view";':
		'import t_run_try from "../../../../src/render/runTry";',
	'import { t_run_branch } from "@torpor/view";':
		'import t_run_branch from "../../../../src/render/runControlBranch";',
	'import { t_list_item } from "@torpor/view";':
		'import t_list_item from "../../../../src/render/newListItem";',
	'import { t_run_list } from "@torpor/view";':
		'import t_run_list from "../../../../src/render/runList";',
	'import { t_add_fragment } from "@torpor/view";':
		'import t_add_fragment from "../../../../src/render/addFragment";',
	'import { t_add_element } from "@torpor/view";':
		'import t_add_element from "../../../../src/render/addElement";',
	'import { t_attribute } from "@torpor/view";':
		'import t_attribute from "../../../../src/render/setAttribute";',
	'import { t_head_element } from "@torpor/view";':
		'import t_head_element from "../../../../src/render/headElement";',
	'import { t_class } from "@torpor/view";':
		'import t_class from "../../../../src/render/buildClasses";',
	'import { t_style } from "@torpor/view";':
		'import t_style from "../../../../src/render/buildStyles";',
	'import { t_portal } from "@torpor/view";':
		'import t_portal from "../../../../src/render/portal";',
	'import { t_dynamic } from "@torpor/view";':
		'import t_dynamic from "../../../../src/render/setDynamicElement";',
	'import { t_fmt } from "@torpor/view";': 'import t_fmt from "../../../../src/render/formatText";',
	'import { t_fragment } from "@torpor/view";':
		'import t_fragment from "../../../../src/render/getFragment";',
	'import { t_fragment_el } from "@torpor/view";':
		'import t_fragment_el from "../../../../src/render/getElementFragment";',
	'import { t_first_inside } from "@torpor/view";':
		'import t_first_inside from "../../../../src/render/firstInsideNode";',
	'import { t_event } from "@torpor/view";':
		'import t_event from "../../../../src/render/addEvent";',
	'import { t_animate } from "@torpor/view";':
		'import t_animate from "../../../../src/render/addAnimation";',
	'import { t_animate_move } from "@torpor/view";':
		'import t_animate_move from "../../../../src/render/animateMove";',
	'import { t_root } from "@torpor/view";': 'import t_root from "../../../../src/render/nodeRoot";',
	'import { t_root_el } from "@torpor/view";':
		'import t_root_el from "../../../../src/render/nodeRootElement";',
	'import { t_anchor } from "@torpor/view";':
		'import t_anchor from "../../../../src/render/nodeAnchor";',
	'import { t_child } from "@torpor/view";':
		'import t_child from "../../../../src/render/nodeChild";',
	'import { t_next } from "@torpor/view";': 'import t_next from "../../../../src/render/nodeNext";',
	'import { t_skip } from "@torpor/view";': 'import t_skip from "../../../../src/render/nodeSkip";',
	'import { t_save_hydration } from "@torpor/view";':
		'import t_save_hydration from "../../../../src/render/saveHydration";',
	'import { t_restore_hydration } from "@torpor/view";':
		'import t_restore_hydration from "../../../../src/render/restoreHydration";',
	'import { t_frg } from "@torpor/view";':
		'import t_frg from "../../../../src/render/createFragment";',
	'import { t_elm } from "@torpor/view";':
		'import t_elm from "../../../../src/render/createElement";',
	'import { t_txt } from "@torpor/view";': 'import t_txt from "../../../../src/render/createText";',
	'import { t_cmt } from "@torpor/view";':
		'import t_cmt from "../../../../src/render/createComment";',
	'import { type ListItem } from "@torpor/view";':
		'import type ListItem from "../../../../src/types/ListItem";',
	'import { type ListItemSpec } from "@torpor/view";':
		'import type ListItemSpec from "../../../../src/types/ListItemSpec";',
	'import { type SlotRender } from "@torpor/view";':
		'import type SlotRender from "../../../../src/types/SlotRender";',
	'import { $watch } from "@torpor/view/ssr";':
		'import $watch from "../../../../src/ssr/$serverWatch";',
	'import { $cache } from "@torpor/view/ssr";':
		'import $cache from "../../../../src/ssr/$serverCache";',
	'import { $run } from "@torpor/view/ssr";': 'import $run from "../../../../src/ssr/$serverRun";',
	'import { $onmount } from "@torpor/view/ssr";':
		'import $onmount from "../../../../src/ssr/$serverOnmount";',
	'import { $unwrap } from "@torpor/view/ssr";':
		'import $unwrap from "../../../../src/ssr/$serverUnwrap";',
	'import { $raw } from "@torpor/view/ssr";': 'import $raw from "../../../../src/ssr/$serverRaw";',
	'import { t_portal } from "@torpor/view/ssr";':
		'import t_portal from "../../../../src/ssr/serverPortal";',
	'import { $peek } from "@torpor/view/ssr";':
		'import $peek from "../../../../src/ssr/$serverPeek";',
	'import { $batch } from "@torpor/view/ssr";':
		'import $batch from "../../../../src/ssr/$serverBatch";',
	'import { $async } from "@torpor/view/ssr";':
		'import $async from "../../../../src/ssr/$serverAsync";',
	'import { $pending } from "@torpor/view/ssr";':
		'import $pending from "../../../../src/ssr/$serverPending";',
	'import { $refresh } from "@torpor/view/ssr";':
		'import $refresh from "../../../../src/ssr/$serverRefresh";',
	'import { t_server_flush } from "@torpor/view/ssr";':
		'import { serverFlush as t_server_flush } from "../../../../src/ssr/serverSentinels";',
	'import { t_await_server } from "@torpor/view/ssr";':
		'import t_await_server from "../../../../src/ssr/runServerAwait";',
	'import { t_await_get } from "@torpor/view/ssr";':
		'import { currentServerAwait as t_await_get } from "../../../../src/ssr/serverAwaitState";',
	'import { t_await_set } from "@torpor/view/ssr";':
		'import { setServerAwait as t_await_set } from "../../../../src/ssr/serverAwaitState";',
	'import { t_spread } from "@torpor/view/ssr";':
		'import t_spread from "../../../../src/ssr/spreadAttributes";',
	'import { $rest } from "@torpor/view/ssr";': 'import $rest from "../../../../src/watch/$rest";',
	'import { $id } from "@torpor/view/ssr";': 'import $id from "../../../../src/ssr/$serverId";',
	'import { t_ids_begin } from "@torpor/view/ssr";':
		'import { idsBegin as t_ids_begin } from "../../../../src/ssr/$serverId";',
	'import { t_ids_end } from "@torpor/view/ssr";':
		'import { idsEnd as t_ids_end } from "../../../../src/ssr/$serverId";',
	'import { t_render_context } from "@torpor/view/ssr";':
		'import { renderContext as t_render_context } from "../../../../src/ssr/renderContext";',
	'import { t_fmt } from "@torpor/view/ssr";':
		'import t_fmt from "../../../../src/ssr/formatText";',
	'import { t_fmt_raw } from "@torpor/view/ssr";':
		'import t_fmt_raw from "../../../../src/render/formatText";',
	'import { t_attr } from "@torpor/view/ssr";':
		'import t_attr from "../../../../src/render/formatAttributeText";',
	'import { t_attr_if } from "@torpor/view/ssr";':
		'import t_attr_if from "../../../../src/ssr/buildAttribute";',
	'import { t_class } from "@torpor/view/ssr";':
		'import t_class from "../../../../src/ssr/buildClasses";',
	'import { t_style } from "@torpor/view/ssr";':
		'import t_style from "../../../../src/ssr/buildStyles";',
	'import { t_slot_guard } from "@torpor/view/ssr";':
		'import t_slot_guard from "../../../../src/ssr/slotGuard";',
	'import { t_print } from "@torpor/view";':
		'import t_print from "../../../../src/debug/printNode";',
	'import { type ServerSlotRender } from "@torpor/view/ssr";':
		'import type ServerSlotRender from "../../../../src/types/ServerSlotRender";',
};
