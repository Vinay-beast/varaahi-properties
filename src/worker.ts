import { handle } from '@astrojs/cloudflare/handler';
import { httpsRedirect, secureResponse } from './backend/security';

// Run before Astro's asset shortcut so HTTP cannot bypass the redirect via a static file.
export default {
  async fetch(request: Request, env: Parameters<typeof handle>[1], context: ExecutionContext) {
    const url = new URL(request.url);
    const target = httpsRedirect(url);
    if (target) return secureResponse(new Response(null, { status: 308, headers: { Location: target } }), false);
    try { return secureResponse(await handle(request, env, context), url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/')); }
    catch { return secureResponse(new Response('Service temporarily unavailable.', { status: 503 }), true); }
  }
};
