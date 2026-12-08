import { fireEvent, render, screen } from "@torpor/testing";
import { expect, test } from "vite-plus/test";
import Counter from "./Counter.torp";

test("the counter counts presses", () => {
	render(Counter);

	const button = screen.getByRole("button");
	expect(button.textContent).toContain("Pressed 0 times");

	fireEvent.click(button);
	expect(button.textContent).toContain("Pressed 1 time");
});
