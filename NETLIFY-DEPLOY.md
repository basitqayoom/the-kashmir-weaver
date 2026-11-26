# Netlify deployment — historical

> **This is no longer the active host.** The site was moved to Vercel
> (`the-kashmir-weaver-store`) and all three domains now point there — see
> `VERCEL-DEPLOY.md`. The Netlify site still exists but receives no traffic.

**Live (then):** <https://thekashmir-weaver.netlify.app>
**Netlify site:** `the-kashmir-weaver` (`9672e9ee-c9e0-4ee0-aaaf-5a703c985bb1`)
**Deploy:** `6b01a38b79455ef2fd353fad` (production, 394 product pages prerendered)
**Domains:** `thekashmirweaver.com` (primary), `www`, `.shop`, `www.shop`, `.in`, `www.in`

The Vercel project/config was **not** modified. It was returning
`HTTP 402 DEPLOYMENT_DISABLED` before the move and no longer receives traffic.

---

## Final state

### DNS delegation (registrar)

| Domain | Nameservers |
| --- | --- |
| `thekashmirweaver.com` | `dns1-4.p02.nsone.net` |
| `thekashmirweaver.shop` | `dns1-4.p09.nsone.net` |
| `thekashmirweaver.in` | `dns1-4.p01.nsone.net` |

Changed through the Hostinger API (`PUT /api/domains/v1/portfolio/{domain}/nameservers`).
Netlify DNS zones hold apex + `www` records for each domain.

### TLS

One issued Let's Encrypt certificate covering all six names:

```
DNS:thekashmirweaver.com, DNS:*.thekashmirweaver.com
DNS:thekashmirweaver.shop, DNS:*.thekashmirweaver.shop
DNS:thekashmirweaver.in, DNS:*.thekashmirweaver.in
```

### Live matrix

```
thekashmirweaver.com            200
www.thekashmirweaver.com        301 -> https://thekashmirweaver.com/
thekashmirweaver.shop           301 -> https://thekashmirweaver.com/
www.thekashmirweaver.shop       301 -> https://thekashmirweaver.com/
thekashmirweaver.in             301 -> https://thekashmirweaver.com/
www.thekashmirweaver.in         301 -> https://thekashmirweaver.com/
http://thekashmirweaver.com     301 -> https://thekashmirweaver.com/
```

Production headers: `server: Netlify`, HSTS `max-age=63072000; includeSubDomains;
preload`, no `X-Robots-Tag` (only `*.netlify.app` previews are noindexed).

### SEO / performance checks on the live domain

- canonical: `https://thekashmirweaver.com` (unchanged)
- `/robots.txt`, `/sitemap.xml`, product pages: 200
- images: direct `cdn.shopify.com` URLs, `/_next/image` not used (unchanged)
- consent geo: `tkw-consent-region=opt-out` from Netlify's `x-nf-geo` (India)
- Lighthouse (mobile, simulated): **SEO 100**, accessibility 97, performance 87,
  best-practices 79, LCP 3.2 s, CLS 0.003, TTFB 431 ms.
  Best-practices is dinged by a third-party cookie (YouTube embed) + DevTools
  inspector issues, both pre-existing. Performance is limited by the existing
  `images.unoptimized: true` setting (1.7 MB of unoptimised Shopify images), not
  by the host change.

---

## What changed in the repo

- `netlify.toml` — build command, publish dir, Node 22.
- `src/proxy.ts` — reads Netlify's `x-nf-geo` (consent parity with Vercel's
  `x-vercel-ip-country`); adds `X-Robots-Tag: noindex` on `*.netlify.app` hosts.
- `src/components/ConsentGatedAnalytics.tsx` — Vercel-only scripts skipped off
  Vercel; GA4 `G-2WQQF2JKTQ` still collects.
- `package-lock.json` — synced so `npm ci` succeeds.
- `.gitignore` — ignores `.netlify/`.

`next.config.ts` is untouched: redirects, rewrites (`/sitemap.xml`), headers,
ISR and `images.unoptimized` behave exactly as before.

---

## Optional follow-ups

1. **Three integrations were only in Vercel** and could not be recovered from the
   repo or this machine, so they are off (the rest of the site works):
   - `META_CAPI_ACCESS_TOKEN` — server-side Meta purchase events (client pixel works)
   - `SHOPIFY_WEBHOOK_SECRET` — `/api/webhooks/shopify/orders-create` validation
   - `NEXT_PUBLIC_PINTEREST_TAG_ID` — Pinterest Ads tag (build-time)

   Add them under **Site configuration → Environment variables**, then redeploy.

2. **Function region** — functions run in US East (Ohio); region selection needs
   Pro/Enterprise. Singapore (`sin`) is the closest option for an India audience.

3. **Future deploys** — this deploy was published from this machine with
   `netlify deploy --build --prod`. Either repeat that, or connect the GitHub repo
   in the Netlify UI for automatic deploys on push.

4. **Image performance** — if you want the Lighthouse performance score up,
   removing `images.unoptimized` would let Netlify Image CDN resize/convert the
   Shopify images (est. ~1.7 MB savings). This intentionally was not changed.
