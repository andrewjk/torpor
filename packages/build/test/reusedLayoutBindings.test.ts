// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { build, parse } from "@torpor/view/compile";
import { ok } from "../src/response";
import navigate from "../src/nav/navigate";
import client from "../src/state/client";
import Router from "../src/site/Router";
import type ManifestRoute from "../src/types/ManifestRoute";
import { LAYOUT_ROUTE, PAGE_ROUTE } from "../src/types/RouteType";

// Compiles a component the way the bundler plugin does, into a temp module
async function compile(name: string, source: string, server = false): Promise<any> {
	const parsed = parse(source);
	if (!parsed.ok || !parsed.template) throw new Error(parsed.errors.map((e) => e.message).join());
	const suffix = server ? "server" : "client";
	const file = path.join(import.meta.dirname, "temp", `ReusedLayout${name}-${suffix}.ts`);
	fs.writeFileSync(file, build(parsed.template, { server }).code);
	return (await import(/* @vite-ignore */ file)).default;
}

// Server-renders the layout around a page into #app, for hydration
async function serverRender(url: string, layoutSource: string, pageSource: string) {
	const Layout = await compile("ServerLayout" + layoutSource.length, layoutSource, true);
	const Page = await compile("ServerPage", pageSource, true);
	const $props = { data: {} };
	const $page = { url: new URL(url), status: 200, error: { message: "" }, form: undefined };
	const { body } = await Layout(
		$props,
		{ $page },
		{
			_: async (_: unknown, $context: any) => (await Page($props, $context)).body,
		},
	);
	document.getElementById("app")!.innerHTML = body;
}

const layout = (footer: boolean) => `
export default function Layout($props: { data?: Record<string, any> }) {
	let { $page } = $context;

	@render {
		@if (!$page.meta?.bare) {
			<Header data={$props.data} />
		}
		<slot />
		${footer ? "@if (!$page.meta?.bare) { <footer>footer</footer> }" : ""}
	}
}

function Header($props: { data?: Record<string, any> }) {
	@render {
		<header>
			@if ($props.data) {
				<span class="path">{$context.$page.url.pathname}</span>
			}
			@if ($props.data?.workspace) {
				<span class="workspace">{$props.data.workspace}</span>
			}
		</header>
	}
}
`;

const page = (name: string) => `
export default function Page($props: { data?: Record<string, any> }) {
	@head {
		<title>${name}</title>
	}

	@render {
		<p>${name}</p>
		@if ($props.data?.workspace) {
			<Nav workspace={$props.data.workspace} />
		}
		<ul>
			@for (let item of $props.data?.items ?? []) {
				@key = item
				<li><Field name={item} /></li>
			}
		</ul>
	}
}

function Nav($props: { workspace: string }) {
	@render {
		<nav>{$props.workspace} {$context.$page.url.pathname}</nav>
	}
}

function Field($props: { name: string }) {
	let $state = $watch({ value: "" });
	$context.field = $state;

	@render {
		<input name={$props.name} &value={$state.value} />
	}
}
`;

beforeEach(() => {
	client.router = new Router();
	client.layoutStack = [];
	client.prefetchedData = {};
	client.prefetchedServerData = {};
	client.viewTransitions = false;
	document.body.innerHTML = '<div id="app"></div>';
	vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

// The header re-runs its blocks as each navigation updates the layout's data,
// between clearing the old page and rendering the new one. The new page must
// still be linked where the old one was, after the header: linked before the
// header's blocks, clearing it on the next navigation took them along and
// the header stopped updating for good.
test.each([
	["with content after the slot", true],
	["with nothing after the slot", false],
])("a reused layout's bindings follow every navigation, %s", async (_, footer) => {
	const source = layout(footer);
	const Layout = await compile(footer ? "Layout" : "LayoutNoFooter", source);
	const pages = ["a", "b", "c", "d"];
	const routes: ManifestRoute[] = [
		{
			path: "/_layout",
			type: LAYOUT_ROUTE,
			endPoint: () => Promise.resolve({ default: { component: Layout } }),
			subFolder: undefined,
		},
	];
	for (const name of pages) {
		const Page = await compile("Page" + name.toUpperCase(), page(name));
		routes.push({
			path: "/" + name,
			type: PAGE_ROUTE,
			endPoint: () =>
				Promise.resolve({
					default: {
						component: Page,
						meta: {},
						// Only some pages have a workspace, for the header
						load: () =>
							ok(name === "b" || name === "d" ? { workspace: name, items: ["x", "y"] } : {}),
					},
				}),
			subFolder: undefined,
		});
	}
	client.router.addPages(routes);

	await serverRender("http://localhost/a", source, page("a"));
	expect(await navigate(new URL("http://localhost/a"), true)).toEqual({ type: "rendered" });
	expect(document.querySelector(".path")!.textContent).toBe("/a");

	for (const name of ["b", "c", "d", "a", "c", "d", "b"]) {
		expect(await navigate(new URL("http://localhost/" + name))).toEqual({ type: "rendered" });
		expect(document.querySelector(".path")!.textContent).toBe("/" + name);
		expect(document.querySelector(".workspace")?.textContent).toBe(
			name === "b" || name === "d" ? name : undefined,
		);
		expect(document.querySelector("p")!.textContent).toBe(name);
	}
});
