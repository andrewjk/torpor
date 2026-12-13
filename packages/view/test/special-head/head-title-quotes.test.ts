import { expect, test } from "vite-plus/test";
import importComponent from "../importComponent";
import mountComponent from "../mountComponent";

const source = `
export default function HeadTitleQuotes() {
	@head {
		<title>Say "hi" \`now\`</title>
	}
}
`;

test("a title without spans can have quotes in it", async () => {
	const component = await importComponent(import.meta.filename, source, "client");
	mountComponent(document.createElement("div"), component, {});
	expect(document.title).toBe('Say "hi" `now`');
});
