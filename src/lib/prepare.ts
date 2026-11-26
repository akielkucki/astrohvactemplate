// Turns site.json + resources.json into the data the pages render.
// Pure functions only (no Astro imports), so the build checks in src/integrations can reuse them.
// Paths in the result have no leading slash ("services/boiler-repair/"); components pass them through url().

type Data = Record<string, any>;

const isObj = (v: unknown): v is Data => v !== null && typeof v === 'object' && !Array.isArray(v);
export const pad = (n: number) => String(n).padStart(2, '0');
const telDigits = (s: unknown) => String(s || '').replace(/[^\d+]/g, '');
const formatUsPhone = (s: unknown) => {
  let d = String(s || '').replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') d = d.slice(1);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(s || '');
};

export const slugify = (s: unknown) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// Per-item placeholders use single braces: {town}, {group}, {name}.
export const fill = (tpl: unknown, vals: Data) =>
  String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in vals ? String(vals[k]) : m));

const fmtDate = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime())
    ? String(iso || '')
    : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

const words = (v: unknown): number =>
  typeof v === 'string'
    ? v.split(/\s+/).filter(Boolean).length
    : Array.isArray(v)
      ? v.reduce((n, x) => n + words(x), 0)
      : isObj(v)
        ? Object.values(v).reduce((n: number, x) => n + words(x), 0)
        : 0;

function deepMerge(target: Data, source: Data) {
  for (const [k, v] of Object.entries(source || {})) {
    if (isObj(v) && isObj(target[k])) deepMerge(target[k], v);
    else target[k] = v;
  }
  return target;
}

// {{tokens}} inside JSON strings let copy reference other fields, like "No heat in {{area.primaryTown}}?".
const TOKEN = /\{\{\s*([\w.]+)\s*\}\}/g;
const lookup = (root: Data, path: string) =>
  path.split('.').reduce<any>((o, k) => (o == null ? undefined : o[k]), root);

function interpolate(value: any, root: Data, missing: Set<string> | null, where: string): any {
  if (typeof value === 'string') {
    return value.replace(TOKEN, (m, p) => {
      const v = lookup(root, p);
      if (v == null || typeof v === 'object') {
        if (!missing) return m; // Keep it for the next pass.
        missing.add(`{{${p}}} in site.json ${where}`);
        return '';
      }
      return String(v);
    });
  }
  if (Array.isArray(value)) return value.map((v, i) => interpolate(v, root, missing, `${where}[${i}]`));
  if (isObj(value)) {
    const out: Data = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = k.startsWith('_') ? v : interpolate(v, root, missing, where ? `${where}.${k}` : k);
    }
    return out;
  }
  return value;
}

export function pickSeason(setting: unknown, now = new Date()): 'winter' | 'summer' {
  if (setting === 'winter' || setting === 'summer') return setting;
  const m = now.getMonth(); // 0 = Jan
  return m >= 10 || m <= 2 ? 'winter' : 'summer'; // Nov through Mar is heating season
}

function photoOf(raw: Data | undefined, fallback: Data) {
  const p: Data = { caption: '', eager: false, ...fallback, ...(raw || {}) };
  p.hasSrc = Boolean(p.src);
  return p;
}

export function prepare(rawSite: Data, rawResources: Data | null, now = new Date()) {
  const missing = new Set<string>();
  const season = pickSeason(rawSite.season, now);
  let site: Data = structuredClone(rawSite);
  if (!site.resources) site.resources = structuredClone(rawResources || { groups: [], articles: [] });
  deepMerge(site, (rawSite.seasonal || {})[season] || {});
  delete site.seasonal;

  // Three passes so a value can point at a value that points at another value.
  for (let i = 0; i < 3; i++) site = interpolate(site, site, i === 2 ? missing : null, '');

  const { business, contact, hours, area, reviews, plan, sms } = site;

  site.season = season;
  site.isWinter = season === 'winter';
  site.year = now.getFullYear();
  site.site.url = String(site.site.url || '').replace(/\/+$/, '');
  site.site.ogImageUrl = site.site.ogImage
    ? /^https?:/.test(site.site.ogImage)
      ? site.site.ogImage
      : `${site.site.url}/${site.site.ogImage.replace(/^\/+/, '')}`
    : '';

  contact.phoneHref = `tel:${telDigits(contact.phone)}`;
  contact.smsHref = contact.sms ? `sms:${telDigits(contact.sms)}` : '';
  contact.smsDisplay = !contact.sms
    ? ''
    : telDigits(contact.sms) === telDigits(contact.phone)
      ? contact.phoneDisplay
      : formatUsPhone(contact.sms);
  contact.emailHref = contact.email ? `mailto:${contact.email}` : '';
  contact.cityLine = [contact.city, [contact.state, contact.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');

  // ----- Services -----
  const groups: Data[] = (site.serviceGroups?.length ? site.serviceGroups : [{ id: 'all', name: 'Services' }]).map(
    (g: Data) => ({ ...g }),
  );
  const enabled: Data[] = (site.services || []).filter((s: Data) => s.enabled !== false);
  const known = new Set(groups.map((g) => g.id));
  for (const s of enabled) if (!known.has(s.group)) s.group = groups[0].id;
  const services = groups.flatMap((g) => enabled.filter((s) => s.group === g.id));
  services.forEach((s, i) => {
    const g = groups.find((x) => x.id === s.group)!;
    const slug = s.slug || s.id;
    Object.assign(s, {
      num: pad(i + 1),
      slug,
      url: `services/${slug}/`,
      menuName: s.menuName || s.homeName || s.name,
      groupName: g.name,
      signsTitle: s.signsTitle || 'Signs it is time to call',
      signs: s.signs || [],
      common: s.common || [],
      faq: s.faq || [],
      topic: s.topic || 'Something else',
      urgent: Boolean(s.urgent),
      photo: photoOf(s.photo, {
        alt: `${s.name} on a job in ${area.primaryTown}`,
        need: `A real photo of ${s.name.toLowerCase()} work on a local job.`,
        path: `services (id "${s.id}") photo.src`,
        width: 1500,
        height: 1000,
      }),
    });
  });
  for (const s of services) s.related = services.filter((o) => o.group === s.group && o !== s);
  site.services = services;
  const home = services.filter((s) => s.home !== false);
  home.forEach((s, i) => {
    s.homeNum = pad(i + 1);
  });
  site.servicesRepair = home.filter((s) => s.path === 'repair');
  site.servicesInstall = home.filter((s) => s.path !== 'repair');
  site.serviceGroups = groups
    .map((g) => ({ ...g, title: g.title || g.name, intro: g.intro || '', items: services.filter((s) => s.group === g.id) }))
    .filter((g) => g.items.length)
    .map((g, i) => ({ ...g, alt: i % 2 === 1 }));

  // ----- Areas -----
  area.townPages = area.townPages !== false;
  area.groups = (area.groups || []).map((g: Data) => {
    const towns = (g.towns || []).map((t: string | Data) => (typeof t === 'string' ? { name: t } : { ...t }));
    return { ...g, slug: slugify(g.name), towns };
  });
  area.towns = [];
  for (const g of area.groups) {
    for (const t of g.towns) {
      t.slug = t.slug || slugify(t.name);
      t.url = `areas/${t.slug}/`;
      t.hasPage = area.townPages && t.page !== false;
      t.groupName = g.name;
      t.intro = t.intro || fill(area.townIntro, { town: t.name, group: g.name });
      t.homes = t.homes || '';
      t.note = t.note || '';
      t.custom = Boolean(t.homes || t.note);
      area.towns.push(t);
    }
    for (const t of g.towns) t.nearby = g.towns.filter((o: Data) => o !== t);
  }
  area.allTowns = area.towns.map((t: Data) => t.name);

  // ----- Resources -----
  const res: Data = site.resources;
  const rGroups: Data[] = (res.groups || []).map((g: Data) => ({ ...g }));
  const rKnown = new Set(rGroups.map((g) => g.id));
  if (!rGroups.length) rGroups.push({ id: 'all', name: 'Guides' });
  const articles: Data[] = (res.articles || [])
    .filter((a: Data) => a.enabled !== false)
    .map((a: Data) => {
      const g = rGroups.find((x) => x.id === a.group) || rGroups[0];
      const sections = (a.sections || []).map((s: Data) => ({ h: s.h || '', p: s.p || [], list: s.list || [] }));
      const updatedIso = a.updated || res.updated || '';
      return {
        ...a,
        group: rKnown.has(a.group) ? a.group : rGroups[0].id,
        groupName: g.name,
        url: `resources/${a.slug}/`,
        menuTitle: a.menuTitle || a.title,
        summary: a.summary || '',
        sections,
        whenToCall: a.whenToCall || '',
        updatedIso,
        updated: updatedIso ? fmtDate(updatedIso) : '',
        readTime: `${Math.max(2, Math.round(words([a.title, a.summary, sections, a.whenToCall]) / 200))} min read`,
        serviceLinks: (a.services || []).map((id: string) => services.find((s) => s.id === id)).filter(Boolean),
      };
    });
  for (const a of articles) a.siblings = articles.filter((o) => o.group === a.group && o !== a);
  for (const s of services) s.guides = articles.filter((a) => (a.services || []).includes(s.id));
  res.articles = articles;
  res.groups = rGroups
    .map((g) => ({ ...g, intro: g.intro || '', items: articles.filter((a) => a.group === g.id) }))
    .filter((g) => g.items.length);
  res.page = res.page || { h1: 'Resources', lead: '' };

  // ----- Mega menu -----
  const nav: Data = site.nav || {};
  const menu = (key: string, fallbackLabel: string, hub: string, menuGroups: Data[]) => {
    const m: Data = {
      id: key,
      label: fallbackLabel,
      hub,
      ctaLabel: '',
      ctaText: '',
      ctaButton: `All ${fallbackLabel.toLowerCase()}`,
      ...(nav[key] || {}),
      groups: menuGroups.filter((g) => g.items.length),
    };
    m.cols = m.groups.length;
    return m;
  };
  site.navMenus = [
    menu('services', 'Services', 'services/', site.serviceGroups.map((g: Data) => ({
      name: g.name,
      items: g.items.map((s: Data) => ({ label: s.menuName, url: s.url })),
    }))),
    menu('areas', 'Areas', 'areas/', area.groups.map((g: Data) => ({
      name: g.name,
      items: g.towns.map((t: Data) => ({ label: t.name, url: t.hasPage ? t.url : `areas/#${g.slug}` })),
    }))),
    menu('resources', 'Resources', 'resources/', res.groups.map((g: Data) => ({
      name: g.name,
      items: g.items.map((a: Data) => ({ label: a.menuTitle, url: a.url })),
    }))),
  ].filter((m) => m.groups.length);

  // ----- Social proof -----
  // Anything marked "sample": true is demo-only. It renders while demo.enabled is true and is
  // dropped from the build otherwise, so invented ratings, reviews, or projects can never ship.
  const demoOn = Boolean(site.demo?.enabled);
  const samples = new Set<string>();
  const keep = (x: Data | undefined, label: string) => {
    if (x?.sample) samples.add(label);
    return Boolean(x) && (!x!.sample || demoOn);
  };
  const pct = (r: unknown) => Math.max(0, Math.min(100, (Number(r) / 5) * 100)).toFixed(1);
  const rating = (label: string, r: Data | undefined) => {
    if (!r?.rating || !r.count || !keep(r, `reviews.${label.toLowerCase()}`)) return null;
    return { label, rating: String(r.rating), count: String(r.count), url: r.url || '', sample: Boolean(r.sample), pct: pct(r.rating) };
  };
  site.ratings = [rating('Google', reviews.google), rating('Yelp', reviews.yelp)].filter(Boolean);
  site.ratingsSample = site.ratings.some((r: Data) => r.sample);
  // Only a real Google rating with a listing link goes into schema.
  const g: Data = reviews.google || {};
  site.hasRating = Boolean(g.rating && g.count && g.url && !g.sample);

  const f: Data | undefined = reviews.featured;
  site.featuredReview =
    f?.quote && keep(f, 'reviews.featured')
      ? { ...f, url: f.url || '', source: f.source || '', town: f.town || '', sample: Boolean(f.sample), pct: pct(f.rating || 5) }
      : null;
  reviews.items = (reviews.items || []).filter((r: Data) => keep(r, 'reviews.items'));
  site.hasReviews = reviews.items.length > 0;

  site.projects = (site.projects || [])
    .filter((p: Data) => keep(p, 'projects'))
    .map((p: Data, i: number) => ({
      ...p,
      num: pad(i + 1),
      sample: Boolean(p.sample),
      town: p.town || '',
      tag: p.tag || '',
      facts: p.facts || [],
      serviceLink: services.find((s) => s.id === p.service) || null,
      photo: photoOf(p.photo, { alt: p.title, need: 'A real photo of this job.', path: `projects[${i}].photo.src`, width: 1500, height: 1125 }),
    }));
  site.projectsSample = site.projects.some((p: Data) => p.sample);
  site.samples = [...samples];

  site.marquee = site.marquee || { items: [] };
  site.marquee.items = (site.marquee.items || []).map((x: string | Data) =>
    typeof x === 'string' ? { name: x, logo: '' } : { logo: '', ...x },
  );

  // ----- Everything else -----
  const trust: Data[] = [];
  if (business.yearFounded) trust.push({ label: 'Established', value: business.yearFounded });
  if (business.license) trust.push({ label: business.insured ? 'Licensed & insured' : 'Licensed', value: business.license });
  else if (business.insured) trust.push({ label: 'Insurance', value: 'Fully insured' });
  if (business.coi) trust.push({ label: 'Buildings', value: 'COI available for your building' });
  const certs = [business.epa608 && 'EPA 608', business.nate && 'NATE'].filter(Boolean);
  if (certs.length) trust.push({ label: 'Certified', value: certs.join(' and ') });
  trust.push({ label: 'Hours', value: hours.allDay ? '24/7 dispatch' : hours.display });
  for (const extra of site.trustExtra || []) trust.push(extra);
  site.trust = trust;

  plan.includesAll = [...(plan.includes || []), ...(plan.priorityScheduling ? ['Priority scheduling when something breaks'] : [])];
  sms.ownerSample = fill(sms.ownerTemplate, sms.sample || {});

  for (const [key, photo] of Object.entries<Data>(site.photos || {})) {
    Object.assign(photo, { key, path: `photos.${key}.src`, hasSrc: Boolean(photo.src), caption: photo.caption || '', eager: key === 'hero' });
  }

  return { site, missing };
}

// Every page the build should produce, as paths without a leading slash. Used by the sitemap.
export function allPaths(site: Data): string[] {
  return [
    '',
    'services/',
    ...site.services.map((s: Data) => s.url),
    'areas/',
    ...site.area.towns.filter((t: Data) => t.hasPage).map((t: Data) => t.url),
    'resources/',
    ...site.resources.articles.map((a: Data) => a.url),
    'contact/',
    'privacy/',
    'terms/',
  ];
}

// Printed after every production build. Items here are things to fix before the site goes live.
export function launchChecklist(site: Data): string[] {
  const todo: string[] = [];
  if (site.demo.enabled) todo.push('Demo mode is on: demo bar shows and pages are noindex. Set demo.enabled to false at launch.');
  if (!site.form.endpoint) todo.push('form.endpoint is empty: the form simulates sending and no texts go out.');
  if (/example\.(com|org|net)/.test(site.site.url)) todo.push('site.url is still example.com (canonical links, sitemap, schema).');
  if (/555-?01\d\d/.test(site.contact.phoneDisplay)) todo.push('contact.phone is a fictional 555 number.');
  if (/example\.(com|org|net)/.test(site.contact.email || '')) todo.push('contact.email is a placeholder.');
  if (!site.business.license) todo.push('business.license is empty: trust strip, footer, and FAQ skip it.');
  else if (/0{6}/.test(site.business.license)) todo.push('business.license looks like a placeholder.');
  if (site.samples.length) {
    todo.push(
      site.demo.enabled
        ? `Sample social proof is showing (demo only): ${site.samples.join(', ')}. Replace with the client's real ratings, review, and jobs, then delete "sample": true.`
        : `Sample social proof was left out of this build: ${site.samples.join(', ')}. Add the client's real ones to show those sections.`,
    );
  }
  if (!site.hasRating) todo.push('No real Google rating with a listing URL (reviews.google): it stays out of schema.');
  if (!site.hasReviews) todo.push('reviews.items is empty: the reviews section is hidden (never invent quotes).');
  for (const p of Object.values<Data>(site.photos || {})) {
    if (!p.hasSrc) todo.push(`photos.${p.key} is a placeholder: ${p.need}`);
  }
  const svcNoPhoto = site.services.filter((s: Data) => !s.photo.hasSrc).map((s: Data) => s.id);
  if (svcNoPhoto.length) todo.push(`${svcNoPhoto.length} service pages use a photo placeholder (services[].photo.src): ${svcNoPhoto.join(', ')}`);
  const generic = site.area.towns.filter((t: Data) => t.hasPage && !t.custom).map((t: Data) => t.name);
  if (generic.length) {
    todo.push(`${generic.length} town pages have only generic copy. Add "homes" or "note" per town in area.groups to make each page useful: ${generic.join(', ')}`);
  }
  if (!site.site.ogImage) todo.push('site.ogImage is empty: add a 1200x630 job photo for link previews.');
  if (!site.legal.updated) todo.push('legal.updated is empty on Privacy and Terms.');
  return todo;
}
