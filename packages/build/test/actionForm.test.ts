import { expect, test } from "vite-plus/test";
import { actionForms } from "../src/nav/actionForm";

test("each action's form posts to its own url", () => {
	const forms = actionForms();
	expect(forms.create.name).toBe("create");
	expect(forms.create.action).toBe("?/create");
	expect(forms.default.action).toBe("?/default");
	expect(forms["a b"].action).toBe("?/a%20b");
	// The same form each time
	expect(forms.create).toBe(forms.create);
});

test("fields are their own names", () => {
	const { fields } = actionForms().create;
	expect(fields.title).toBe("title");
	expect(fields.body).toBe("body");
	expect(`${fields.title}`).toBe("title");
});

test("result is the page's form result only when it was this action's", () => {
	const forms = actionForms();
	const page = { form: { id: 1 }, formAction: "create" };
	expect(forms.create.result(page)).toEqual({ id: 1 });
	expect(forms.remove.result(page)).toBeUndefined();
	expect(forms.create.result(undefined)).toBeUndefined();
	expect(forms.create.result({ formAction: "create" })).toBeUndefined();
});

test("symbol and promise lookups don't make forms or fields", () => {
	const forms = actionForms() as any;
	expect(forms[Symbol.iterator]).toBeUndefined();
	expect(forms.then).toBeUndefined();
	expect(forms.create.fields[Symbol.toPrimitive]).toBeUndefined();
});
