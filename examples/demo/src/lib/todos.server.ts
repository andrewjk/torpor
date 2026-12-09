import type { StandardSchemaV1 } from "@torpor/build/schema";

// The todos are kept in memory, so they reset when the server restarts. A
// real site would use a database (see `db` in @torpor/build/services)

export interface Todo {
	id: number;
	text: string;
	done: boolean;
}

let nextId = 4;
const todos: Todo[] = [
	{ id: 1, text: "Read the remote functions docs", done: true },
	{ id: 2, text: "Add a todo (try one with “fail” in it)", done: false },
	{ id: 3, text: "Tick something off", done: false },
];

/** Waits a while, so the page's optimistic updates and pending states can be seen. */
export function slowly(ms = 700): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function listTodos(): Todo[] {
	return todos.map((todo) => ({ ...todo }));
}

export function addTodo(text: string): Todo {
	const todo = { id: nextId++, text, done: false };
	todos.push(todo);
	return { ...todo };
}

export function updateTodo(
	id: number,
	changes: { text?: string; done?: boolean },
): Todo | undefined {
	const todo = todos.find((t) => t.id === id);
	if (!todo) return undefined;
	Object.assign(todo, changes);
	return { ...todo };
}

export function deleteTodo(id: number): boolean {
	const index = todos.findIndex((t) => t.id === id);
	if (index >= 0) todos.splice(index, 1);
	return index >= 0;
}

// Schemas for the request bodies. Any Standard Schema library (zod, valibot,
// arktype...) works; these are written by hand to keep the demo's
// dependencies down. They type the bodies that `remote()` callers send

type Issue = { message: string; path?: string[] };

function schema<T>(check: (value: any) => T | Issue[]): StandardSchemaV1<T, T> {
	return {
		"~standard": {
			version: 1,
			vendor: "demo",
			validate(value) {
				const result = check(value);
				return Array.isArray(result) ? { issues: result } : { value: result };
			},
		},
	};
}

export const newTodo = schema<{ text: string }>((value) =>
	typeof value?.text === "string" && value.text.trim()
		? { text: value.text.trim() }
		: [{ message: "A todo needs some text", path: ["text"] }],
);

export const todoChanges = schema<{ text?: string; done?: boolean }>((value) => {
	const changes: { text?: string; done?: boolean } = {};
	if (typeof value?.done === "boolean") changes.done = value.done;
	if (typeof value?.text === "string" && value.text.trim()) changes.text = value.text.trim();
	return Object.keys(changes).length ? changes : [{ message: "Nothing to change" }];
});
