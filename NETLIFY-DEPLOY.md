# Netlify deployment — current state

**Deployed and live:** <https://the-kashmir-weaver.netlify.app>
**Netlify site ID:** `9672e9ee-c9e0-4ee0-aaaf-5a703c985bb1`
**Team:** The Kashmir Weaver's team (`the-kashmir-weaver`)

The Vercel project/config was **not** touched. (It is still returning
`HTTP 402 DEPLOYMENT_DISABLED`, which is why this move was needed.)

Only one step is left: **change the nameservers at Hostinger** for the three
domains. Everything on the Netlify side is already configured.

---

## What is done

| Item | Status |
| --- | --- |
| Netlify site created | ✅ `the-kashmir-weaver` |
| Production deploy | ✅ deploy `6b01a38b79455ef2fd353fad`, 394 product pages prerendered, 1 function + 3 edge functions |
| Env vars on Netlify (11) | ✅ storefront token, store domain, session secret, customer-account IDs, Meta pixel, Resend, etc. |
| Custom domain `thekashmirweaver.com` | ✅ attached (SSL pending DNS) |
| Aliases `www`, `.shop`, `.in` | ✅ attached, all 301 to the primary domain |
| Netlify DNS zones + records | ✅ 3 zones, apex + `www` NETLIFY records created |
| Vercel config | ✅ untouched |

### Verified on the live Netlify URL

```
$ curl -sI https://the-kashmir-weaver.netlify.app/
HTTP/2 200
server: Netlify
strict-transport-security: max-age=31536000; includeSubDomains; preload
x-content-type-options: nosniff
x-frame-options: SAMEORIGIN
permissions-policy: camera=(), microphone=(), geolocation=(), browsing-topics=()
x-robots-tag: noindex, nofollow          # preview host only
set-cookie: tkw-consent-region=opt-out   # Netlify x-nf-geo decoded (India)
```

| Route | Result |
| --- | --- |
| `/`, `/shop`, `/blog` | 200 |
| `/products/pashmina-zari-reversible-shawl` | 200 |
| `/sitemap.xml` | 200 `application/xml` (index) |
| `/robots.txt` | 200 |
| `/api/fx-rates`, `/api/catalog-products` | 200 JSON with live products |
| `/collections/all` | 308 → `/shop` |
| `/journal/foo` | 301 → `/blog/foo` |
| canonical | `https://thekashmirweaver.com` (absolute, unchanged) |
| images | direct `cdn.shopify.com` URLs, no `/_next/image` (unchanged) |

Lighthouse (mobile, simulated throttling): performance **84**, accessibility **96**,
best-practices **100**, SEO **69**. The SEO score is low *only* because the
preview host sends `X-Robots-Tag: noindex`; on `thekashmirweaver.com` the header is
not set and the crawlability audit passes. TTFB from India is ~0.9 s because
functions run in US East (Ohio) on the Free plan — see "Optional follow-ups".

---

## The only remaining step: nameservers at Hostinger

Log in to Hostinger → **Domains** → select the domain → **DNS / Nameservers** →
**Change nameservers**, and set:

| Domain | Nameservers |
| --- | --- |
| `thekashmirweaver.com` | `dns1.p02.nsone.net`, `dns2.p02.nsone.net`, `dns3.p02.nsone.net`, `dns4.p02.nsone.net` |
| `thekashmirweaver.shop` | `dns1.p09.nsone.net`, `dns2.p09.nsone.net`, `dns3.p09.nsone.net`, `dns4.p09.nsone.net` |
| `thekashmirweaver.in` | `dns1.p01.nsone.net`, `dns2.p01.nsone.net`, `dns3.p01.nsone.net`, `dns4.p01.nsone.net` |

Current values for reference: `.com` uses `ns1/ns2.vercel-dns.com`; `.shop` and
`.in` use Hostinger's `*.dns-parking.com`. There are no MX/SPF/DMARC records to
preserve (verified), so email is not affected.

Propagation is usually minutes. Netlify then issues the TLS certificates
automatically (CAA already allows Let's Encrypt).

The zones are already correct — checked directly against Netlify's nameservers
before delegation:

```
$ dig +short @dns1.p02.nsone.net thekashmirweaver.com A
52.74.6.109
13.215.239.219
$ dig +short @dns1.p09.nsone.net www.thekashmirweaver.shop
the-kashmir-weaver.netlify.app.
$ curl -sI -H "Host: thekashmirweaver.shop" http://63.176.8.218/
HTTP/1.1 301 Moved Permanently
Location: https://thekashmirweaver.com/
$ curl -sI -H "Host: thekashmirweaver.com" http://13.215.239.219/
HTTP/1.1 200 OK
```

(A tiny record change was needed for the two aliases: their apex uses an `ALIAS`
and `www` a `CNAME` to `the-kashmir-weaver.netlify.app`, because `NETLIFY`-type
records only publish for the site's primary domain.)

### After the switch, verify

```bash
dig +short NS thekashmirweaver.com          # expect dns1-4.p02.nsone.net
curl -sI https://thekashmirweaver.com | head -6        # 200, server: Netlify
curl -sI https://www.thekashmirweaver.com/ | grep -i location   # 301 -> apex
curl -sI https://thekashmirweaver.shop/ | grep -i location      # 301 -> apex
curl -sI https://thekashmirweaver.in/ | grep -i location        # 301 -> apex
curl -s  https://thekashmirweaver.com/sitemap.xml | head -3
curl -s  https://thekashmirweaver.com/ | grep -o '<link rel="canonical"[^>]*>'
```

Then in Google Search Console: **Sitemaps** → confirm
`https://thekashmirweaver.com/sitemap.xml` fetches; **URL Inspection** → request
indexing for the home page and one product.

---

## Optional follow-ups (not required for the move)

1. **Restore the last three integrations.** These were only in Vercel and could
   not be recovered from the repo or this machine, so they are currently off
   (everything else works):
   - `META_CAPI_ACCESS_TOKEN` — server-side Meta purchase events (client pixel works)
   - `SHOPIFY_WEBHOOK_SECRET` — `/api/webhooks/shopify/orders-create` validation
   - `NEXT_PUBLIC_PINTEREST_TAG_ID` — Pinterest Ads tag (build-time)

   Add them in Netlify → Site configuration → Environment variables, then
   redeploy. Nothing else needs to change.

2. **Function region.** Netlify functions default to US East (Ohio) and region
   selection is a Pro/Enterprise feature. For an India-first audience, set
   **Functions → Region → Singapore (`sin`)** after upgrading; that cuts the
   ~0.9 s HTML TTFB to roughly the network RTT to Singapore.

3. **Future deploys.** This deploy was published from this machine with
   `netlify deploy --build --prod`. To deploy updates later, either run that
   command again, or connect the GitHub repo in the Netlify UI
   (**Project configuration → Build & deploy → Link repository**) for automatic
   deploys on push.

4. **Vercel Analytics / Speed Insights** no longer render off Vercel (their
   `/_vercel/*` scripts would 404). GA4 `G-2WQQF2JKTQ` still collects. If you want
   Netlify-side traffic/RUM, enable Netlify Analytics on the site.

---

## What changed in the repo

- `netlify.toml` — build command, publish dir, Node 22.
- `src/proxy.ts` — Netlify `x-nf-geo` support (consent parity) and
  `X-Robots-Tag: noindex` for `*.netlify.app` hosts.
- `src/components/ConsentGatedAnalytics.tsx` — Vercel-only scripts skipped off Vercel.
- `package-lock.json` — synced so `npm ci` works.
- `.gitignore` — ignores `.netlify/`.
