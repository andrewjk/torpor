import { afterEach, expect, test, vi } from "vite-plus/test";
import s3, { parseList } from "../src";

const options = {
	bucket: "photos",
	region: "us-east-1",
	accessKeyId: "AKIDEXAMPLE",
	secretAccessKey: "secret",
};

afterEach(() => {
	vi.unstubAllGlobals();
});

function stubFetch(respond: (request: Request) => Response) {
	const requests: Request[] = [];
	vi.stubGlobal("fetch", async (input: RequestInfo, init?: RequestInit) => {
		const request = new Request(input, init);
		requests.push(request);
		return respond(request);
	});
	return requests;
}

test("put and get send signed requests to the bucket's host", async () => {
	const requests = stubFetch((request) =>
		request.method === "GET"
			? new Response("hello", {
					headers: {
						"Content-Type": "text/plain",
						ETag: '"abc"',
						"Last-Modified": new Date(0).toUTCString(),
					},
				})
			: new Response(null),
	);
	const storage = s3(options);
	await storage.put("a dir/b.txt", "hello", { contentType: "text/plain" });
	const file = await storage.get("a dir/b.txt");

	expect(requests[0].method).toBe("PUT");
	expect(requests[0].url).toBe("https://photos.s3.us-east-1.amazonaws.com/a%20dir/b.txt");
	expect(requests[0].headers.get("Authorization")).toMatch(
		/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//,
	);
	expect(requests[0].headers.get("Content-Type")).toBe("text/plain");
	expect(await file?.text()).toBe("hello");
	expect(file?.etag).toBe('"abc"');
	expect(file?.uploaded).toEqual(new Date(0));
});

test("a custom endpoint uses path-style urls", async () => {
	const requests = stubFetch(() => new Response(null, { status: 404 }));
	const storage = s3({
		...options,
		region: undefined,
		endpoint: "https://acct.r2.cloudflarestorage.com",
	});
	expect(await storage.get("x.png")).toBeUndefined();
	expect(requests[0].url).toBe("https://acct.r2.cloudflarestorage.com/photos/x.png");
});

test("keys with . or .. segments are rejected, as urls resolve them", async () => {
	const requests = stubFetch(() => new Response("x"));
	const hosted = s3(options);
	const pathStyle = s3({ ...options, endpoint: "https://acct.r2.cloudflarestorage.com" });
	// (Otherwise these reach another bucket, and another user's file)
	await expect(pathStyle.get("a/../../other-bucket/secret.txt")).rejects.toThrow(
		"Invalid storage key",
	);
	await expect(hosted.put("users/1/../2/avatar.png", "x")).rejects.toThrow("Invalid storage key");
	await expect(hosted.delete("./a.png")).rejects.toThrow("Invalid storage key");
	await expect(hosted.signedUrl!("a/../b.png")).rejects.toThrow("Invalid storage key");
	expect(requests).toEqual([]);

	// Dots inside a name are fine
	await hosted.get("a/..b/.c/d..png");
	expect(requests[0].url).toBe("https://photos.s3.us-east-1.amazonaws.com/a/..b/.c/d..png");
});

test("failures include S3's error code", async () => {
	stubFetch(() => new Response("<Error><Code>AccessDenied</Code></Error>", { status: 403 }));
	await expect(s3(options).put("a", "b")).rejects.toThrow("403 AccessDenied");
});

test("list reads ListObjectsV2 pages", async () => {
	const requests = stubFetch(
		() =>
			new Response(`<?xml version="1.0"?><ListBucketResult>
<IsTruncated>true</IsTruncated><NextContinuationToken>tok&amp;en</NextContinuationToken>
<Contents><Key>a/1 &amp; 2.txt</Key><LastModified>2026-01-02T03:04:05.000Z</LastModified><Size>12</Size></Contents>
</ListBucketResult>`),
	);
	const page = await s3(options).list({ prefix: "a/", limit: 10, cursor: "prev" });
	const url = new URL(requests[0].url);
	expect(url.searchParams.get("list-type")).toBe("2");
	expect(url.searchParams.get("prefix")).toBe("a/");
	expect(url.searchParams.get("max-keys")).toBe("10");
	expect(url.searchParams.get("continuation-token")).toBe("prev");
	expect(page).toEqual({
		files: [{ key: "a/1 & 2.txt", size: 12, uploaded: new Date("2026-01-02T03:04:05.000Z") }],
		cursor: "tok&en",
	});
	expect(
		parseList("<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>"),
	).toEqual({
		files: [],
		cursor: undefined,
	});
});

test("signedUrl presigns a url that expires", async () => {
	const url = new URL(await s3(options).signedUrl!("a.png", { expiresIn: 60 }));
	expect(url.origin).toBe("https://photos.s3.us-east-1.amazonaws.com");
	expect(url.searchParams.get("X-Amz-Expires")).toBe("60");
	expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
});

test("missing credentials say how to set them", async () => {
	vi.stubEnv("AWS_ACCESS_KEY_ID", "");
	await expect(s3({ bucket: "b", region: "x", secretAccessKey: "s" }).get("a")).rejects.toThrow(
		"AWS_ACCESS_KEY_ID",
	);
	vi.unstubAllEnvs();
});
