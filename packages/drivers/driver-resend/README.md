# torpor/driver-resend

A mail driver for [torpor/build](../../build)'s services
(`@torpor/build/services`), sending with [Resend](https://resend.com).

```ts
// site.config.ts
import { resend } from "@torpor/driver-resend";

site.mail = resend({ from: "My Site <hello@example.com>" });
```

The api key defaults to `RESEND_API_KEY` from the environment.
