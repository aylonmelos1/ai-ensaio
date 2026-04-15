export interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  API_URL: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // If the request is for the API, proxy it to the backend
    if (url.pathname.startsWith('/api/')) {
      const backendUrl = new URL(url.pathname + url.search, env.API_URL || 'http://localhost:3000');
      
      const proxyRequest = new Request(backendUrl.toString(), request);
      // We set x-forwarded-host so the backend knows the original host (useful for TRUST_PROXY)
      proxyRequest.headers.set('x-forwarded-host', url.host);

      return fetch(proxyRequest);
    }

    // Otherwise, serve the static frontend assets from the ASSETS binding
    return env.ASSETS.fetch(request);
  },
};