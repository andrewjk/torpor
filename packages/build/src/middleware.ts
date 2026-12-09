/**
 * Ready-made middleware: add the ones that apply to every request to
 * `site.middleware`, and the others to a route's `middleware`. Server-only:
 * client code can't import this module.
 */
import basicAuth, { type BasicAuthOptions } from "./middleware/basicAuth";
import bodyLimit, { type BodyLimitOptions } from "./middleware/bodyLimit";
import compress, { type CompressOptions } from "./middleware/compress";
import cors, { type CorsOptions } from "./middleware/cors";
import csrf, { type CsrfOptions } from "./middleware/csrf";
import jwt, {
	type JwtAlgorithm,
	type JwtOptions,
	type JwtPayload,
	signJwt,
	verifyJwt,
} from "./middleware/jwt";
import rateLimit, { type RateLimitOptions } from "./middleware/rateLimit";
import requestId, { type RequestIdOptions } from "./middleware/requestId";
import secureHeaders, { type SecureHeadersOptions } from "./middleware/secureHeaders";
import serverTiming, { type ServerTimingOptions, type Timing } from "./middleware/serverTiming";

export {
	basicAuth,
	bodyLimit,
	compress,
	cors,
	csrf,
	jwt,
	rateLimit,
	requestId,
	secureHeaders,
	serverTiming,
	signJwt,
	verifyJwt,
};

export type {
	BasicAuthOptions,
	BodyLimitOptions,
	CompressOptions,
	CorsOptions,
	CsrfOptions,
	JwtAlgorithm,
	JwtOptions,
	JwtPayload,
	RateLimitOptions,
	RequestIdOptions,
	SecureHeadersOptions,
	ServerTimingOptions,
	Timing,
};
