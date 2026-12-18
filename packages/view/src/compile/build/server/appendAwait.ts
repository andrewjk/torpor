import type Builder from "../../utils/Builder";
import nextVarName from "../utils/nextVarName";
import type BuildServerStatus from "./BuildServerStatus";

/**
 * Appends `const <name> = await <expression>;` to a server render, setting the
 * current server await state again after the `await`. The state is a
 * module-level pointer (`$async` reads and `@await` boundaries find their
 * enclosing boundary through it), and another render running concurrently
 * (another request) may set it while this one waits.
 */
export default function appendAwait(
	name: string,
	expression: string,
	status: BuildServerStatus,
	b: Builder,
): void {
	status.imports.add("t_await_get");
	status.imports.add("t_await_set");
	const state = nextVarName("aw", status);
	b.append(`const ${state} = t_await_get();`);
	b.append(`const ${name} = await ${expression};`);
	b.append(`t_await_set(${state});`);
}
