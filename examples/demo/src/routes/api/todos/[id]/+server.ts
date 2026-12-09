import { deleteTodo, slowly, todoChanges, updateTodo } from "@/lib/todos.server";
import type { ServerEndPoint } from "@torpor/build";
import { notFound, ok } from "@torpor/build/response";

const schema = { patch: todoChanges };

export default {
	schema,

	patch: async (event) => {
		await slowly();
		const todo = updateTodo(Number(event.params.id), await event.json());
		return todo ? ok(todo) : notFound();
	},

	del: async (event) => {
		await slowly();
		return deleteTodo(Number(event.params.id)) ? ok({ deleted: true }) : notFound();
	},
} satisfies ServerEndPoint<"/api/todos/[id]", typeof schema>;
