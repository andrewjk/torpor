import { expect, test } from "vite-plus/test";
import $watch from "../../src/watch/$watch";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

// A title with a template literal holding two interpolations, alongside text
// with quotes and a backtick, and another span
const source = `
export default function HeadTitleTemplate($props: { section: string, name?: string, site: string }) {
	@head {
		<title>Say "hi" \`now\` {\`\${$props.section} · \${$props.name ?? ""}\`} | {$props.site}</title>
	}
}
`;

test("a title's template literal keeps its interpolations on the client", async () => {
	const $state = $watch({
		section: "Members",
		name: "Test" as string | undefined,
		site: "Conjurant",
	});
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(document.createElement("div"), component, $state);
	expect(document.title).toBe('Say "hi" `now` Members · Test | Conjurant');

	$state.name = undefined;
	expect(document.title).toBe('Say "hi" `now` Members · | Conjurant');
});

test("and on the server", async () => {
	const component = await importComponent(import.meta.filename, source, "server");
	const { head } = await component({ section: "Members", name: "Test", site: "Conjurant" });
	expect(head).toContain("Members · Test | Conjurant</title>");
});
