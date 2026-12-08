import type ListItemSpec from "./ListItemSpec";
import type MoveAnimation from "./MoveAnimation";
import type Region from "./Region";

export default interface ListItem extends Region, ListItemSpec {
	/** The item's elements that animate moving (`transition-move`), if any */
	moves?: MoveAnimation[];
}
