# Moving the site to Netlify

Status: **repo is Netlify-ready and verified locally.** The remaining steps need
credentials only the account owner has (Netlify login, the Vercel env values,
and the Hostinger DNS panel), so they can't be done from code.

The existing Vercel project is left untouched. No Vercel setting, project or
deployment is modified by any step below.

---

## Why this is urgent

`https://thekashmirweaver.com` currently answers **HTTP 402 `DEPLOYMENT_DISABLED`**
from Vercel (same for `www`, `.shop` and `.in`). The site is down, not slow.

```
$ curl -sI https://thekashmirweaver.com | head -4
HTTP/2 402
x-vercel-error: DEPLOYMENT_DISABLED
server: Vercel
```

---

## What is already done in the repo

| Change | Why |
| --- | --- |
| `netlify.toml` | Build command, publish dir, Node 22, telemetry off. Netlify auto-applies its Next.js 16 adapter (OpenNext) — nothing pinned. |
| `src/proxy.ts` | Reads Netlify's `x-nf-geo` header so EU/UK consent gating behaves exactly as it did with Vercel's `x-vercel-ip-country`. Also adds `X-Robots-Tag: noindex` to `*.netlify.app` previews so they can never compete with the real domain. |
| `src/components/ConsentGatedAnalytics.tsx` | Vercel Analytics/Speed Insights only render on Vercel (`NEXT_PUBLIC_VERCEL_ENV`). On Netlify they would 404; skipping them avoids dead requests. GA4 (`G-2WQQF2JKTQ`) still covers analytics. |

Nothing else in `next.config.ts` changes:

- `images.unoptimized: true` stays, so `next/image` emits plain `<img>` with the
  same Shopify/Unsplash URLs. **No image-CDN transform, no HTML change, no CLS
  change.**
- All `redirects()`, `rewrites()` (`/sitemap.xml` → `/sitemap/index.xml`) and
  `headers()` are handled by the Netlify adapter.
- `revalidate = 3600` pages, `/api/*` route handlers and the Shopify `proxy.ts`
  run the same way (Netlify function + edge function).

Locally verified: `npm run typecheck` passes, `npm run build` compiles and
type-checks (it only stops at page-data collection because the Shopify secrets
are not on this machine), and `netlify build --offline --dry` detects
`Using Next.js Runtime - v5.16.8` with the correct 7-step flow.

---

## Step 1 — Create the Netlify site

1. Log in at <https://app.netlify.com> → **Add new site → Import an existing project**.
2. Pick GitHub → `basitqayoom/the-kashmir-weaver` → branch `main`.
3. Build settings are read from `netlify.toml` (`npm run build`, publish `.next`).
   Confirm Node is **22** (already pinned in `netlify.toml`).
4. **Do not** add `@netlify/plugin-nextjs` manually. Netlify applies the current
   adapter automatically and keeps it updated.

Or from this machine, if you'd rather use the CLI:

```bash
npm i -g netlify-cli
netlify login
netlify init            # link this repo to the new site
netlify env:import .env.production   # after Step 2
netlify deploy --build --prod
```

## Step 2 — Environment variables (copy the values from Vercel)

Vercel dashboard → the `the-kashmir-weaver` project → **Settings → Environment
Variables** → copy each value into Netlify → **Site configuration → Environment
variables**. Production scope.

Required for the **build** (build fails without the first two):

| Variable | Notes |
| --- | --- |
| `PUBLIC_STORE_DOMAIN` | `70yuey-sr.myshopify.com` unless changed |
| `PUBLIC_STOREFRONT_API_TOKEN` | public Storefront API token |
| `PUBLIC_STOREFRONT_API_VERSION` | defaults to `2026-01` if unset |
| `NEXT_PUBLIC_PINTEREST_TAG_ID` | inlined at build time |

Required at **runtime**:

| Variable | Used by |
| --- | --- |
| `SESSION_SECRET` | customer account sessions |
| `PUBLIC_STORE_URL` | account/checkout redirects |
| `PUBLIC_CHECKOUT_DOMAIN` | checkout URL override (optional) |
| `SHOPIFY_WEBHOOK_SECRET` | `/api/webhooks/shopify/orders-create` |
| `META_CAPI_ACCESS_TOKEN`, `META_PIXEL_ID`, `PUBLIC_META_PIXEL_ID` | Meta CAPI + pixel |
| `META_CAPI_TEST_EVENT_CODE` | optional |
| `CONCIERGE_EMAIL_FROM`, `CONCIERGE_EMAIL_TO`, `RESEND_API_KEY` | `/api/concierge` |

After adding them: **Deploys → Trigger deploy → Clear cache and deploy site**.

The Shopify webhook in `shopify.app.toml` already targets
`https://thekashmirweaver.com/api/webhooks/shopify/orders-create`, so it keeps
working after the domain moves — no Shopify change needed.

## Step 3 — Check the Netlify URL before touching DNS

Open `https://<site>.netlify.app` and check: home, a product, a collection,
`/blog`, add-to-cart, `/sitemap.xml`, `/robots.txt`, and `/api/fx-rates`.
Preview/default URLs are served with `X-Robots-Tag: noindex`, so they can't be
indexed while you test.

Recommended, once the site works: **Site configuration → Functions → Region →
Singapore (`sin`)** (Pro/Enterprise). Netlify has no Mumbai region; the default
is Ohio, which would add ~200 ms to Indian SSR/API requests. Static pages are
edge-cached either way.

## Step 4 — Point the domains at Netlify

DNS facts verified today:

- `.com` nameservers are `ns1/ns2.vercel-dns.com`; registrar **Hostinger**.
- `.shop` and `.in` use Hostinger DNS (`*.dns-parking.com`) with an A record to
  Vercel (`76.76.21.21`).
- No MX, SPF or DMARC records exist, so there is no email to migrate.
- CAA allows `letsencrypt.org`, which Netlify uses.

### 4a. `thekashmirweaver.com` (apex + www)

In Netlify: **Domain management → Add a domain** → `thekashmirweaver.com` →
choose **Netlify DNS**. Netlify shows four nameservers
(`dns1.p0X.nsone.net`, …). Then, at **Hostinger → Domains → thekashmirweaver.com
→ DNS / Nameservers**, replace the Vercel nameservers with those four.

Netlify then serves the apex and `www` automatically and issues the certificate.
No record for the apex needs to be created by hand.

If you must keep DNS away from Netlify (not recommended here), the equivalent
records are `ALIAS/ANAME @ → apex-loadbalancer.netlify.com` (preferred) or
`A @ → 75.2.60.5` (fallback), plus `CNAME www → <site>.netlify.app`. The apex
currently lives in Vercel DNS, and the domain is attached to the Vercel project,
so changing it there would mean editing Vercel — avoided on purpose.

### 4b. `.shop` and `.in`

Add both as **domain aliases** in Netlify (Domain management → Add a domain →
"Add domain alias"). Then in Hostinger DNS for each domain:

```
A     @     75.2.60.5
CNAME www   <site>.netlify.app
```

(Or switch their nameservers to Netlify DNS too, same as 4a.)

Netlify redirects every alias to the primary domain with a **301**, matching the
current `proxy.ts` behaviour, so link equity still consolidates on `.com`.

Set `thekashmirweaver.com` as the **primary domain** in Netlify. That also makes
`<site>.netlify.app` 301 to it.

## Step 5 — Post-cutover verification

```bash
# 200 + Netlify, not 402
curl -sI https://thekashmirweaver.com | head -6

# 301s that must be preserved
curl -sI https://www.thekashmirweaver.com/ | grep -iE "^(HTTP|location)"
curl -sI https://thekashmirweaver.shop/ | grep -iE "^(HTTP|location)"
curl -sI https://thekashmirweaver.com/journal/anything | grep -iE "^(HTTP|location)"
curl -sI https://thekashmirweaver.com/collections/all | grep -iE "^(HTTP|location)"

# SEO surface unchanged
curl -s  https://thekashmirweaver.com/robots.txt
curl -sI https://thekashmirweaver.com/sitemap.xml | head -3
curl -s  https://thekashmirweaver.com/ | grep -o '<link rel="canonical"[^>]*>'

# Security headers from next.config.ts survived
curl -sI https://thekashmirweaver.com | grep -iE "strict-transport|x-content-type|x-frame|permissions-policy"
```

Then, in Google Search Console (same property, no change needed):

1. **Sitemaps** → confirm `https://thekashmirweaver.com/sitemap.xml` is still
   submitted and fetches successfully.
2. **URL Inspection** → test the home page and one product; request indexing for
   the home page so Google re-crawls promptly.
3. Run `npm run lighthouse` (or PageSpeed Insights on the live URL) and compare
   with the pre-migration scores. Expect parity: same HTML, same images, same
   headers.

## Rollback

Nothing on Vercel was changed. To roll back, set the nameservers at Hostinger
back to `ns1.vercel-dns.com` / `ns2.vercel-dns.com` (and the `.shop`/`.in` A
records back to `76.76.21.21`). DNS propagation is minutes at the TTLs seen
today.

---

## Blocker summary

To finish, the account owner needs to provide/do:

1. **Netlify account access** (`netlify login`, or a personal access token) so the
   site can be created and deployed. No Netlify credentials exist on this machine.
2. **The env var values** from the Vercel project (step 2). They are not in this
   repo, in shell env, or anywhere on disk. `next build` cannot complete without
   `PUBLIC_STORE_DOMAIN` + `PUBLIC_STOREFRONT_API_TOKEN`.
3. **Hostinger registrar/DNS access** for the nameserver/record change (step 4).

Everything that can be prepared without those three has been done and verified.
