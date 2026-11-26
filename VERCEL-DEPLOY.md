# Vercel deployment — complete

**Live:** <https://thekashmirweaver.com>
**Vercel project:** `the-kashmir-weaver-store` (team `TKW` / `tkw2026`)
**Production deployment:** `dpl_BtrvTURJcu1w7rdJVmhRwhnNT76G`
**Framework preset:** Next.js (must be set explicitly — see "Gotchas")

The old Vercel project (`the-kashmir-weaver`, which was returning
`402 DEPLOYMENT_DISABLED`) was **not modified**. A new project was created.

---

## Domains

All six hostnames are attached to the new project and verified.

| Hostname | Result |
| --- | --- |
| `thekashmirweaver.com` | 200 |
| `www.thekashmirweaver.com` | 301 → apex |
| `thekashmirweaver.shop` | 301 → apex |
| `www.thekashmirweaver.shop` | 301 → apex |
| `thekashmirweaver.in` | 301 → apex |
| `www.thekashmirweaver.in` | 301 → apex |

`http://` → `https://` is a 308. Each domain has its own certificate
(Google Trust Services, issued by Vercel).

### DNS

DNS is hosted at Hostinger (the registrar), not at Netlify anymore:

| Domain | Nameservers | Apex | `www` |
| --- | --- | --- | --- |
| `thekashmirweaver.com` | `horizon` / `orbit.dns-parking.com` | `216.198.79.1`, `64.29.17.1` | CNAME → `ce673dad641a76b7.vercel-dns-017.com` |
| `thekashmirweaver.shop` | `aster` / `helios.dns-parking.com` | same | same |
| `thekashmirweaver.in` | `apollo` / `athena.dns-parking.com` | same | same |

`.shop` and `.in` keep their existing email setup (Resend DKIM, Amazon SES MX,
SPF, DMARC) — only the A/CNAME records and a `_vercel` TXT verification record
were changed.

Ownership was proven with Vercel TXT challenges
(`_vercel.<domain>` → `vc-domain-verify=…`), because the domains were still
claimed by the old Vercel account. After verification they were transferred to
the new project.

---

## Environment variables (11, production)

`PUBLIC_STORE_DOMAIN`, `PUBLIC_STOREFRONT_API_TOKEN`, `PUBLIC_STOREFRONT_API_VERSION`,
`PUBLIC_STORE_URL`, `PUBLIC_CHECKOUT_DOMAIN`,
`PUBLIC_CUSTOMER_ACCOUNT_API_CLIENT_ID`, `SHOP_ID`, `PUBLIC_META_PIXEL_ID`,
`SESSION_SECRET`, `CONCIERGE_EMAIL_FROM`, `RESEND_API_KEY`.

Not recovered (were only in the old Vercel project):
`META_CAPI_ACCESS_TOKEN`, `SHOPIFY_WEBHOOK_SECRET`, `NEXT_PUBLIC_PINTEREST_TAG_ID`.
Add them in Project → Settings → Environment Variables and redeploy to restore
server-side Meta events, Shopify webhook verification and the Pinterest tag.

---

## Deploying updates

```bash
npx vercel deploy --prod --yes --scope tkw2026
```

Or connect the GitHub repo in the Vercel project for automatic deploys on push.

`vercel.json` is not needed. `.vercelignore` keeps `.next`, `node_modules`,
`.env*` and the Netlify artifacts out of the upload.

---

## Verified on production

- Title `The Kashmir Weaver | Authentic GI-Certified Kashmiri Pashmina`
- Canonical `https://thekashmirweaver.com`
- `/robots.txt`, `/sitemap.xml`, `/sitemap/products.xml`, `/shop`, `/blog`,
  product pages, `/api/catalog-products` → 200
- HSTS `max-age=63072000; includeSubDomains; preload`, no `X-Robots-Tag`
- `/_vercel/insights/script.js` and `/_vercel/speed-insights/script.js` → 200
  (Vercel Analytics is active again)
- Images stay direct `cdn.shopify.com` URLs (`images.unoptimized` unchanged)
- IPv4 and IPv6 both serve the site

---

## Gotchas hit during the move

1. **Framework preset was empty.** Creating the project via `project add` left
   `framework: null`, so Vercel served only `public/` and every Next route 404'd.
   Setting `framework: "nextjs"` and redeploying fixed it.
2. **Domains were claimed by the old Vercel account.** Adding them to the new
   project required TXT verification at the live DNS before they could be
   transferred.
3. **One build failed transiently** on `next/font/google` fetching Google Fonts;
   an immediate retry succeeded.

The Netlify site still exists but no longer receives domain traffic.
