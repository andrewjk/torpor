import runTest from "./test/runTest";
import { fakeMail, memoryKv, memoryStorage } from "./services/memory";

export { fakeMail, memoryKv, memoryStorage, runTest };
export type { FakeMailDriver } from "./services/memory";
