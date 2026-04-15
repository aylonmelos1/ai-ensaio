// Minimal Cloudflare Workers types to keep `tsc` happy for `src/cf-proxy.ts`.
// We intentionally avoid pulling full workers types into the backend build.
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

