# HVAC lead site template

A fast HVAC lead site built from `HVAC_STYLE_GUIDE.md`: Satoshi and JetBrains Mono, warm paper and ink, `#3563ff` accent, 2px buttons, a winter no-heat hero, a 3-field form with an SMS preview, and real Privacy and Terms pages.

It's built with [Astro](https://astro.build) 7. Pages, the layout, and every section are `.astro` components.

The header has full-width dropdown menus for **Services**, **Areas**, and **Resources**. Each item in those menus gets its own page from a dynamic route (`[slug].astro`), so the demo builds 50 pages: 7 main pages, 11 service pages, 22 town pages, and 10 resource guides.

**Every business detail lives in [`site.json`](site.json).** Homeowner guides live in [`resources.json`](resources.json). Change them, rebuild, and you have a new contractor's site. The output in `dist/` is static HTML, one CSS file, and one small JS file, with no framework runtime in the browser.

The demo ships as **Fieldstone Heating & Air** in Doylestown, PA. It's a fictional business with a 555 phone number, and a demo bar on every page says so.

## Quick start

Requires Node 22.23.4 or newer (Astro 7's minimum).

```powershell
npm install
```

```powershell
npm run dev
```

Opens a server at http://localhost:4321. Edit `site.json`, `resources.json`, or anything in `src/` and the page updates.

```powershell
npm run build
```

Writes the finished site to `dist/`, then prints page counts and sizes, any copy problems, and a **launch checklist** of what is still placeholder. `npm run preview` serves the built `dist/` locally.

Deploy `dist/` to any static host (Netlify, Cloudflare Pages, GitHub Pages, S3). Build command: `npm run build`. Output folder: `dist`. Pages build as folders, so URLs look like `/services/boilers/`. To serve the site from a subfolder, set `base` in `astro.config.mjs`. Every link goes through `url()` in `src/lib/site.ts`, so they all follow it.

## Swapping in a real contractor

Work top to bottom through `site.json`, then run `npm run build` and clear every item on the launch checklist.

| Key | What it controls |
| --- | --- |
| `demo.enabled` | Demo bar, `noindex` on every page, and a `Disallow: /` robots.txt. **Set to `false` at launch.** |
| `season` | `"auto"` (Nov to Mar is winter, Apr to Oct is summer), `"winter"`, or `"summer"`. Picks the hero, sample texts, and closing band from `seasonal`. Auto is decided at build time, so rebuild when the season turns. |
| `site.url` | Canonical links, sitemap, and schema. No trailing slash. |
| `site.ogImage` | 1200x630 job photo for link previews, for example `assets/img/og.jpg` (the file goes in `public/assets/img/`). |
| `business.*` | Name, legal name, tagline, year founded, license, and the true/false facts (`insured`, `coi`, `epa608`, `nate`). The trust strip is built from these and skips anything empty or false. |
| `contact.*` | Phone (E.164 like `+12155550142`) and how it is displayed, SMS number (empty hides every "Text us" link), email, address, and the response-time note. Empty `street` hides the street line. |
| `hours.*` | `display` is shown on the page. `schema` uses schema.org format (`Mo-Sa 08:00-18:00`). `allDay: true` shows "24/7 dispatch", so set it only if that's true. |
| `area.*` | Primary town, region, intro, building types, and the town lists grouped by county. **List only towns the client confirms.** A town can be a plain name or an object: `{ "name", "homes", "note", "intro", "page": false }`. `homes` and `note` are what make a town page worth reading, so the launch checklist lists towns that have neither. `townIntro` is the default intro, with `{town}` and `{group}` filled per page. `townPages: false` turns all town pages off. |
| `nav.services` / `nav.areas` / `nav.resources` | Label, hub page (`services/`), and the right-hand call-to-action column (`ctaLabel`, `ctaText`, `ctaButton`) of each dropdown. The link columns are built from `serviceGroups`, `area.groups`, and the groups in `resources.json`. |
| `areasPage` | Heading and intro for `/areas/`. |
| `seasonal.winter` / `seasonal.summer` | Hero eyebrow, H1 lines (the first line is ink, the rest accent blue), support line, the `note` and `noteLink` under the hero photo, sample SMS, and the closing band. |
| `form.*` | `endpoint`, button label, chips, placeholder, `showEmail`, `consentCheckbox`, consent text, and the SMS provider name used in the privacy policy. |
| `sms.*` | Sender label and the owner-alert template. `{name}`, `{phone}`, and `{issue}` are filled from the sample, then live while the visitor types. |
| `servicesSection`, `servicesPage` | Headings and intros for the homepage split and the services hub. |
| `serviceGroups[]` | The columns of the Services dropdown and the sections of `/services/`: `id`, `name`, `title`, `intro`. |
| `services[]` | One entry per service, and one page at `/services/<id>/`. `enabled: false` removes it everywhere, including the menu. `group` picks its column. `path` is `"repair"` (ink half) or `"install"` (paper half) on the homepage, and `home: false` leaves it off the homepage. Page content: `body`, `common`, `signs` (with an optional `signsTitle`), `faq` (also output as FAQ schema), and `photo` (`src`, `width`, `height`, `alt`). `topic` picks the form chip when someone clicks "Request". |
| `steps[]` | The four "How it works" steps. |
| `reviews.google` / `reviews.yelp` | `rating`, `count`, `url`. Shown as badges in the hero, under the support line. Only a Google rating with a `url` and no `sample` flag goes into schema. |
| `reviews.featured` | One strong review (`quote`, `name`, `town`, `source`, `url`), shown under the hero cards. |
| `reviews.items` | More real reviews (`quote`, `name`, `town`) for the reviews section, which stays hidden while the list is empty. |
| `heroCtas.repair` / `heroCtas.install` | The two hero cards: label, text, button, the form chip it preselects (`topic`), and fine print or a secondary link. |
| `marquee` | The scrolling strip under the hero: `label` and `items`. Items can be names or `{ "name", "logo": "assets/img/x.svg" }` (client logos only with permission). |
| `about` | The short about paragraph under the marquee: `lead`, `small`, and `links`. |
| `projectsSection`, `projects[]` | Three recent jobs: `title`, `town`, `tag`, `summary`, `facts` (`k`/`v`), `service` (links to that service page), and `photo`. The first one is shown large. |
| `plan.*` | One maintenance plan. An empty `price` shows `priceFallback` instead. `priorityScheduling: true` adds that line. |
| `faq[]` | Questions and answers. The same text goes into `FAQPage` schema. |
| `photos.*` | `src`, `width`, `height`, `alt`, and `need`, which describes the photo to ask the client for. Put the file in `public/assets/img/` and set `src` to `assets/img/<file>`. An empty `src` shows a marked placeholder block. |
| `legal.*` | Last-updated date and data-retention sentence for Privacy and Terms. |

Any string in `site.json` can reference another value with `{{double.braces}}`, for example `"Call {{contact.phoneDisplay}}"`. Change the phone once and every sentence that uses it updates.

Links stored in `site.json` (`hub`, `noteLink.href`, `about.links`) are site paths without a leading slash, like `services/emergency/` or `areas/`. A `#section` link stays on the same page.

### `resources.json`

The guide library behind the Resources dropdown and `/resources/`. Each article becomes `/resources/<slug>/`.

| Key | What it controls |
| --- | --- |
| `page` | Heading and intro for `/resources/`. |
| `updated` | Default last-updated date, written as `YYYY-MM-DD`. |
| `groups[]` | Dropdown columns and hub sections: `id`, `name`, `intro`. |
| `articles[]` | `slug`, `group`, `title`, `menuTitle` (the shorter menu label), `summary` (also the meta description), `sections` (each with `h`, plus `p` paragraphs and/or a `list`), `whenToCall`, and `services`, the ids of the service pages it links to. Those service pages link back to it under Guides. `enabled: false` hides one. |

The guides are general homeowner advice with no prices or business claims, so the same file can be reused from client to client. `{{tokens}}` such as `{{contact.phoneDisplay}}` work here too.

**Free-text copy is not checked against your switches.** If you turn off a service (PTAC, for example), also edit any FAQ answer or intro that names it.

## Sample social proof

Anything in `site.json` marked `"sample": true` (the demo's Google and Yelp ratings, featured review, and projects) shows only while `demo.enabled` is true, with a small "Sample" tag. Set `demo.enabled` to false and the build leaves sample items out entirely, and the launch checklist names what is missing. Invented ratings, reviews, and jobs can never ship on a live site. To go live, replace each with the client's real data and delete its `sample` flag.

## Homepage order

[`src/pages/index.astro`](src/pages/index.astro) is a list of section components from `src/components/home/`. Move or delete a line to change the page. The `idx` prop is the small section number ("01 Recent work"), so renumber those if you reorder.

1. `<Hero />`: headline, support line, rating badges, two path cards (book a repair on ink, estimate new equipment on white), one featured review, and a tall job photo with a caption and a seasonal note
2. `<Marquee />`: equipment brands, with a Pause button
3. `<About />`: short about paragraph with links
4. `<Projects />`: three recent jobs, one large and two stacked
5. `<TrustStrip />`, `<RequestSection />` (form beside the SMS demo), `<ServicesSplit />`, `<HowItWorks />`, `<Reviews />` (when real ones exist), `<ServiceArea />`, `<Maintenance />`, `<Faq />`, `<Closing />`

## The form and texts

The form posts JSON to `form.endpoint`:

```json
{
  "name": "Jordan Smith",
  "phone": "215-555-0134",
  "email": "",
  "topic": "No heat",
  "issue": "No heat, boiler banging",
  "consent": true,
  "page": "/",
  "submittedAt": "2026-11-18T14:02:11.000Z"
}
```

The endpoint should (1) text the owner, (2) send the customer the auto-reply, (3) append a Google Sheet row, and (4) return any 2xx status. Anything else shows the error state. It must allow CORS from the site's domain.

- **`endpoint` empty** (demo mode): the form waits 1.2 seconds, then shows the success state. The payload is logged to the browser console and nothing is sent.
- **Preview the error state:** add `?form-error` to the URL, for example `/contact/?form-error`.
- **Preselect a chip from a link:** `/contact/?topic=Maintenance#request`. On the same page, `<a href="#request" data-topic="Maintenance">` does the same thing.
- A hidden honeypot field (`website`) catches simple bots.

## Build checks

`npm run build` stops with an error on:

- any em dash in the output, including meta tags, alt text, and schema
- any `{{token}}` left unresolved
- a banned font family (Inter, Geist, Space Grotesk, and others) in the CSS

It warns on banned phrases ("seamless", "top-rated", "Most Popular", and so on), missing values, and pages over the size budget (HTML 100 KB, CSS 40 KB, JS 15 KB). The checks run after Astro writes `dist/`, from the integration in `src/integrations/site-checks.ts`.

## Project layout

```
site.json                      all business details (edit this)
resources.json                 homeowner guides (edit this)
astro.config.mjs               site URL, URL format, and the build checks integration
public/                        copied as-is: favicon.svg, assets/img/ (the client's real photos go here)
src/
  lib/prepare.ts               turns site.json + resources.json into page data (URLs, groups, samples, checklist)
  lib/site.ts                  exports `site` plus url(), abs(), requestHref(), comment()
  lib/schema.ts                JSON-LD for each page
  layouts/Base.astro           <head>, meta, schema, skip link, demo bar, header, footer, dock, site script
  pages/index.astro            homepage, a list of section components
  pages/services/index.astro   services hub     pages/services/[slug].astro   one page per service
  pages/areas/index.astro      service areas    pages/areas/[slug].astro      one page per town
  pages/resources/index.astro  guides hub       pages/resources/[slug].astro  one page per guide
  pages/contact.astro, privacy.astro, terms.astro
  pages/sitemap.xml.ts, robots.txt.ts
  components/                  Header, MegaMenu, Footer, Dock, LeadForm, SmsDemo, RequestBand, Closing,
                               CallCtas, Crumbs, FaqList, AreasList, Photo, Ratings, Stars, FeaturedQuote, Marquee
  components/home/             Hero, About, Projects, TrustStrip, RequestSection, ServicesSplit,
                               HowItWorks, Reviews, ServiceArea, Maintenance, Faq
  components/icons/            IconPhone, IconArrow
  styles/site.css              the one stylesheet (tokens at the top), imported by Base.astro
  scripts/site.js              the one script: dropdown menus, drawer, FAQ, chips, form states, SMS preview, dock
  integrations/site-checks.ts  style guide checks, size budget, and launch checklist after each build
```

Components read data with `import { site } from '../lib/site'` and link with `url('services/')`. Each page passes its title, description, breadcrumbs, and schema keys to `<Base>`. Styles stay in the one global stylesheet rather than scoped `<style>` blocks, so the whole design system is in one file.

Astro 7 trims whitespace between tags the way JSX does. When two inline elements on different lines need a space between them, write `{' '}`.

## Fonts

Satoshi loads from Fontshare (variable, 300 to 900) and JetBrains Mono from Google Fonts. To self-host, which the guide prefers:

1. Download Satoshi from fontshare.com (check the license) and JetBrains Mono from its GitHub releases.
2. Put the `.woff2` files in `public/assets/fonts/`.
3. Add `@font-face` rules with `font-display: swap` at the top of `src/styles/site.css`.
4. Remove the font `<link>`s and preconnects in `src/layouts/Base.astro`, and the Fontshare/Google Fonts paragraph in `src/pages/privacy.astro`.

## Before launch

Run `npm run build` and clear the launch checklist it prints. Also:

- Have the client read the Privacy and Terms pages. They are plain-language starting points, not legal advice.
- Search `src/` and `dist/` for `CLIENT:` comments. Each one marks a fact to confirm.
- Check the hours, the response-time note, and the claims in the FAQ against how the shop really works.

## Dropdown menus

The Services, Areas, and Resources menus follow the full-width dropdown on the Vinco Mechanical restaurant page: a panel the width of the page with link columns under small mono headings, and a call-to-action column on the right. In line with the style guide, Vinco's frosted blur, 22px rounded corners, and drop shadow are left out. The panel is solid ink on hairlines.

- **Desktop (1120px and wider):** hovering with a mouse opens a panel, and moving away closes it. A click opens a panel and keeps it open until you click outside or press Escape. With the keyboard, Enter opens the panel, Tab moves through its links, and Escape closes it and puts focus back on the menu button.
- **Phones and tablets:** the menu button opens a drawer. Each menu expands in place with its links in two columns, and Call, Text, and Request buttons sit at the bottom. The bottom call bar hides while the drawer is open.
- Menus fill themselves from the data. Add a service, town, or guide and it shows up in the right column, and gets its own page.
