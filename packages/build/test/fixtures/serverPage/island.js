// A hand-written island component: hydrates a counter button in place
export default function Island(props, context, _slots, parent) {
	const button = parent.querySelector("button");
	let count = props.start;
	button.textContent = `${count} at ${context.$page.url.pathname}`;
	button.addEventListener("click", () => {
		count++;
		button.textContent = `${count} at ${context.$page.url.pathname}`;
	});
	globalThis.islandMounts = (globalThis.islandMounts ?? 0) + 1;
}
