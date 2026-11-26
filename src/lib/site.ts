// The one place pages and components get their data from.
// Edit site.json and resources.json, not this file.
import rawSite from '../../site.json';
import rawResources from '../../resources.json';
import { prepare } from './prepare';

export const { site, missing } = prepare(rawSite, rawResources, new Date());

const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/** Site-relative path ("services/", "assets/img/x.webp") to a URL that respects Astro's `base`. Leaves tel:, sms:, mailto:, #hash, and full URLs alone. */
export function url(path = ''): string {
  if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(path)) return path;
  return BASE + path.replace(/^\/+/, '');
}

/** Absolute URL for canonical links and schema. */
export const abs = (path = '') => site.site.url + url(path);

/** Where "Request service" buttons point: the form on this page, or the one on Contact. */
export const requestHref = (hasForm: boolean) => (hasForm ? '#request' : url('contact/#request'));

/** An HTML comment for notes to whoever builds the site. Astro renders it as-is, so keep it to plain text. */
export const comment = (text: string) => `<!-- ${String(text).replace(/--/g, '- -').replace(/>/g, '&gt;')} -->`;

export type Crumb = { label: string; href?: string };
export type FaqItem = { q: string; a: string };
