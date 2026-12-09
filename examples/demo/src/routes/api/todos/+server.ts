import { addTodo, listTodos, newTodo, slowly } from "@/lib/todos.server";
import type { ServerEndPoint } from "@torpor/build";
import { created, ok, unprocessable } from "@torpor/build/response";

const schema = { post: newTodo };

export default {
	schema,

	// A query: `remote<typeof todos>("/api/todos").get()`
	get: async () => {
		await slowly(300);
		return ok(listTodos());
	},

	// A command: `.post({ body: { text } })`, with the body typed by the schema
	post: async (event) => {
		const { text } = await event.json();
		await slowly();
		// So that the page can show an optimistic update being taken back
		if (/fail/i.test(text)) {
			return unprocessable({ message: "The server refused that one" });
		}
		return created(addTodo(text));
	},
} satisfies ServerEndPoint<"/api/todos", typeof schema>;
