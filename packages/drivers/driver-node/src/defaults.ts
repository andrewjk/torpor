import { type Drivers, logMail, memoryKv, memoryQueue } from "@torpor/build/services";
import fsStorage from "./fsStorage";
import sqlite from "./sqlite";

/**
 * The drivers a Node site uses for the services it doesn't set: files in
 * `storage/`, key-value entries in memory, mail printed to the console, an
 * SQLite database in `data.db`, and a queue in memory (messages still waiting
 * when the process ends are lost). Nothing is created until it's used.
 */
const drivers: Drivers = {
	storage: fsStorage(),
	kv: memoryKv(),
	mail: logMail(),
	db: sqlite(),
	queue: memoryQueue(),
};

export default drivers;
