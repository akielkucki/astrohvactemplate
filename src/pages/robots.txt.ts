import type { APIRoute } from 'astro';
import { site, abs } from '../lib/site';

// Demo mode blocks every crawler. At launch (demo.enabled false) it allows all and points at the sitemap.
export const GET: APIRoute = () => {
  const body = site.demo.enabled
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n\nSitemap: ${abs('sitemap.xml')}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
