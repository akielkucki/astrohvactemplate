import type { APIRoute } from 'astro';
import { site, abs } from '../lib/site';
import { allPaths } from '../lib/prepare';

export const GET: APIRoute = () => {
  const urls = allPaths(site).map((p) => `  <url><loc>${abs(p)}</loc></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
