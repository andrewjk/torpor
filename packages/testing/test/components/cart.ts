import { $watch } from "@torpor/view";

export interface CartState {
	items: string[];
	saving: boolean;
	error: string;
}

export interface Cart {
	state: CartState;
	add: (item: string) => void;
	save: () => Promise<void>;
}

export function createCart(
	api: { save: (items: string[]) => Promise<void> },
	initial: Partial<CartState> = {},
): Cart {
	const state = $watch<CartState>({ items: [], saving: false, error: "", ...initial });

	return {
		state,
		add(item) {
			state.items.push(item);
		},
		async save() {
			state.saving = true;
			state.error = "";
			try {
				await api.save([...state.items]);
				state.items = [];
			} catch {
				state.error = "Couldn't save the cart";
			} finally {
				state.saving = false;
			}
		},
	};
}
