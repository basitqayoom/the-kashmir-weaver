import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { CONSENT_REGION_COOKIE, type ConsentRegion } from "@/lib/tracking-consent";

const PRIMARY_HOST = "thekashmirweaver.com";

/** EU, EEA, UK and Switzerland require opt-in consent before marketing/analytics cookies. */
const OPT_IN_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
  "IS", "LI", "NO", "GB", "CH",
]);

/**
 * Netlify forwards geolocation to functions/middleware as base64-encoded JSON
 * in `x-nf-geo` (`{"country":{"code":"IN"},...}`). Decode defensively: a
 * malformed header must never break rendering or change the consent default.
 */
function countryFromNetlifyGeo(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    const decoded =
      typeof atob === "function"
        ? atob(value)
        : Buffer.from(value, "base64").toString("utf8");
    const geo = JSON.parse(decoded) as {
      country?: { code?: string } | string;
      country_code?: string;
    };
    const code =
      typeof geo.country === "string"
        ? geo.country
        : (geo.country?.code ?? geo.country_code);
    return code?.toUpperCase();
  } catch {
    return undefined;
  }
}

function visitorCountry(request: NextRequest): string | undefined {
  return (
    request.headers.get("x-vercel-ip-country")?.toUpperCase() ?? // Vercel
    request.headers.get("cf-ipcountry")?.toUpperCase() ?? // Cloudflare
    request.headers.get("x-country")?.toUpperCase() ?? // other proxies
    countryFromNetlifyGeo(request.headers.get("x-nf-geo")) // Netlify
  );
}

function consentRegionFor(request: NextRequest): ConsentRegion {
  // Unknown country stays opt-in (conservative), exactly as before.
  const country = visitorCountry(request);
  if (!country || OPT_IN_COUNTRIES.has(country)) return "opt-in";
  return "opt-out";
}

const REDIRECT_HOSTS = new Set([
  "thekashmirweaver.shop",
  "www.thekashmirweaver.shop",
  "thekashmirweaver.in",
  "www.thekashmirweaver.in",
]);

function mapJournalPath(pathname: string): string | null {
  if (pathname === "/journal" || pathname === "/journal/") return "/blog";
  if (pathname.startsWith("/journal/")) {
    return `/blog${pathname.slice("/journal".length)}`;
  }
  if (pathname.startsWith("/blogs/")) {
    return `/blog${pathname.slice("/blogs".length)}`;
  }
  if (pathname.startsWith("/articles/")) {
    return `/blog${pathname.slice("/articles".length)}`;
  }
  return null;
}

export function proxy(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase() ?? "";
  const { pathname } = request.nextUrl;

  const journalTarget = mapJournalPath(pathname);
  if (journalTarget) {
    const url = request.nextUrl.clone();
    url.pathname = journalTarget;
    return NextResponse.redirect(url, 301);
  }

  if (host === `www.${PRIMARY_HOST}`) {
    const url = request.nextUrl.clone();
    url.host = PRIMARY_HOST;
    return NextResponse.redirect(url, 301);
  }

  if (REDIRECT_HOSTS.has(host)) {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    url.host = PRIMARY_HOST;
    return NextResponse.redirect(url, 301);
  }

  const response = NextResponse.next();
  // Netlify deploy previews / branch deploys / the default *.netlify.app URL
  // duplicate production content. Keep them out of the index while leaving
  // thekashmirweaver.com (and its www/alias redirects) untouched.
  if (host.endsWith(".netlify.app") || host === "netlify.app") {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  const region = consentRegionFor(request);
  if (request.cookies.get(CONSENT_REGION_COOKIE)?.value !== region) {
    response.cookies.set({
      name: CONSENT_REGION_COOKIE,
      value: region,
      path: "/",
      sameSite: "lax",
      secure: true,
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|xml|txt)$).*)",
  ],
};
