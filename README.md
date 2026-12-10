# Indoor Gardening Pro

The rebuilt indoorgardeningpro.com: a Next.js site that replaces the old (compromised) WordPress install.

- **Next.js 15** (App Router) + **Tailwind CSS 4**
- **Neon Postgres** via Drizzle ORM
- **Better Auth** (email and password) for the editor area at `/admin/`
- A **WordPress-style admin** at `/admin/` with a built-in **Rank Math-style SEO** panel and publish gate
- Articles stored as Markdown in the database, rendered and sanitized on the server

Nothing from the old WordPress backup is used except clean, verified image files in `public/uploads/`. All articles in `content/` were written fresh.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate           # create tables in Neon
npm run db:seed              # load the 3 topics, 19 articles and 4 pages from content/
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long password' ADMIN_NAME='Your Name' npm run create-admin
npm run dev
```

Then open http://localhost:3000 and sign in at http://localhost:3000/sign-in/.

### Environment variables

| Name | What |
|---|---|
| `DATABASE_URL` | Neon connection string (pooled). Any non-Neon URL uses node-postgres instead, handy for local Postgres. |
| `BETTER_AUTH_SECRET` | Random 32+ character secret: `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Public site URL, e.g. `https://indoorgardeningpro.com` |
| `NEXT_PUBLIC_SITE_URL` | Same as above; used for canonical URLs and the sitemap |
| `ALLOW_SIGNUP` | Leave unset. Public sign-up is off; editors are created with `npm run create-admin`. |
| `RESEND_API_KEY` | Optional. Sends "Lost your password?" emails through [Resend](https://resend.com). Without it, reset links are only written to the server log. |
| `MAIL_FROM` | Sender for those emails, e.g. `Indoor Gardening Pro <no-reply@indoorgardeningpro.com>` (a domain verified in Resend). |

## Deploying (Vercel)

1. Import the repo in Vercel. The Vercel Neon integration sets `DATABASE_URL` for you.
2. Add `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` (Production and Preview).
3. Deploy. Every production build runs `scripts/deploy-db.ts` before `next build`: it applies pending
   migrations from `/drizzle`, and while the database holds no posts it loads `/content` (topics, articles,
   pages, media library). Once posts exist the seed is skipped, so edits made in `/admin/` are never
   overwritten. Preview builds skip it because they share the production database. Set
   `DB_SETUP_ON_BUILD=0` in Vercel to switch it off, or `=1` to force it on (e.g. locally).
   Then create your admin account from your machine:

   ```bash
   npx vercel link && npx vercel env pull .env.local --environment=production
   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long password' ADMIN_NAME='Your Name' npm run create-admin
   ```

   You can still run `npm run db:migrate` and `npm run db:seed` by hand; `db:seed` overwrites posts with
   the Markdown versions.

4. Point the domain at Vercel.

The build no longer fails if the database is empty or unreachable: pages that are prerendered at build
time (`/` and `/sitemap.xml`) render with no articles and log a warning, then fill in on their next
revalidation. Runtime database errors are still thrown as usual.

## Admin (`/admin/`)

Laid out like WordPress: admin bar, collapsible left menu, list tables with bulk actions, and the classic editor.

| Menu | What you can do |
|---|---|
| Dashboard | At a Glance, recent activity, Rank Math overview (average score, posts below the threshold), Quick Draft |
| Posts / Pages | List, search, filter, bulk edit (category, tags, status), trash/restore. Editor with Visual/Text tabs, media, galleries, columns, buttons, YouTube/Vimeo embeds, affiliate product boxes, revisions and autosave, table of contents toggle |
| Media | Library grid, uploads up to 32 MB (sent in chunks), alt text, crop, rotate, flip and scale |
| Affiliate Products | Product image, affiliate URL (image, name and button all link to it), price, rating, badge, pros/cons, layout (card, horizontal, compact), button text and accent colour, live preview. Insert with `[product id="N"]` |
| Appearance | Menus (header and footer links) and Widgets (announcement bar, footer text, copyright) |
| Users | Administrator, Editor, Author, Contributor and Subscriber roles, password reset emails |
| Tools | Import (WordPress WXR export or this site's JSON) and Export (JSON) |
| Settings | General, Reading (posts per page, discourage search engines), Permalinks |
| Rank Math SEO | SEO Analyzer (every post's score and top issues, recalculate), Redirections (permanent or temporary, with hit counts), General Settings (minimum score and enforcement) |

### SEO scoring and the publish gate

Every post is scored 0 to 100 with Rank Math's test list and weights (`src/lib/seo/analyze.ts`): focus keyword in the SEO title,
meta description, URL, first 10% and subheadings; content length; keyword density; image alt text; internal and external
links; title readability (keyword near the start, number, power and sentiment words); table of contents and short paragraphs.
The extra checks from the n8n content pipeline (no H1 in the body, keyword in the final section, secondary keyword use,
title and meta length) are shown too but don't change the score.

By default a post needs **80** to publish. Below that, Publish saves it as a draft and Update is refused, with the failing
checks listed. Change the minimum, or switch to "warn only", in Rank Math SEO > General Settings. Pages are never blocked.

`npm run seo:audit` checks every article in `content/` (or `-- --db` for the database) and exits non-zero if a published
post is under 80. All 19 seed articles currently score 91 to 94.

## Content

- `content/*.md`: the seed articles and pages. Front matter sets title, excerpt, topic (`category`), featured image and alt text, dates, and the Rank Math fields `focusKeyword`, `seoTitle` and `seoDescription` (optional: `tags`, `toc: false`). File name = URL slug.
- Seeding also registers the images in `public/uploads/` in the Media Library and calculates every post's SEO score.
- After seeding, edit content in `/admin/`. Re-running `db:seed` overwrites articles that share a slug with a file in `content/`.

## URLs

- Articles, pages and topic hubs live at `/<slug>/`, matching the old WordPress URLs.
- Old dated permalinks (`/2022/04/16/<slug>/`) 301 to `/<slug>/`.
- `/wp-admin/` and `/wp-login.php` redirect to the new sign-in.
- Redirects added in Rank Math SEO > Redirections apply to URLs that would otherwise 404. They are looked up only then, so normal page views never query them.

## Scripts

| Script | |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run db:generate` | Create a migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Load `content/` into the database |
| `npm run create-admin` | Create or reset an administrator account |
| `npm run seo:audit` | Score every article with the Rank Math rules; fails if a published post is under 80 |

## Automation API

`/api/automation` is a small JSON API for scheduled jobs: list and read articles, add affiliate products, update an article body, save a new draft, and refresh cached pages. It is off until `AUTOMATION_TOKEN` is set (32+ characters, `openssl rand -hex 32`); callers send `Authorization: Bearer <token>`.

It never publishes, unpublishes, deletes or renames anything. Body updates return the previous body, and a body more than 40% shorter than the current one is refused unless `allowShrink` is sent. The routes are listed at the top of `src/lib/automation/handler.ts`, which is the same file in every site in the network; `src/lib/automation/site.ts` holds what is specific to this site.
