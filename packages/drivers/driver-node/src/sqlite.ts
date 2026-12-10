import { sqlite } from "@torpor/build/services";

// The SQLite driver lives in @torpor/build, which also uses it (in memory) for
// tests; it's here for the Node drivers, and for sites that import it from here
export default sqlite;
export type { SqliteOptions } from "@torpor/build/services";
