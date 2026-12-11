import t_worker_client from "./worker/workerClient";
import t_worker_host from "./worker/workerHost";

// Worker modules (`.worker.ts` files): the code `@torpor/vite` generates for
// the page's side of a call, and for the module's worker
export { t_worker_client, t_worker_host };
