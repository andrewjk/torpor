# torpor/driver-s3

A file storage driver for [torpor/build](../../build)'s services
(`@torpor/build/services`), for AWS S3 and S3-compatible stores (R2's S3 api,
MinIO, Backblaze B2 and others). Requests are signed with
[aws4fetch](https://github.com/mhart/aws4fetch), so it runs on Node and
Cloudflare alike.

```ts
// site.config.ts
import { s3 } from "@torpor/driver-s3";

site.storage = s3({ bucket: "my-site-uploads", region: "ap-southeast-2" });

// Or another store, with its endpoint
site.storage = s3({ bucket: "uploads", endpoint: "https://<account>.r2.cloudflarestorage.com" });
```

Credentials default to `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and
`AWS_SESSION_TOKEN` (and the region to `AWS_REGION`) from the environment.
`storage.signedUrl(key, { expiresIn, method })` makes presigned urls.
