"use client";

import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { useSyncExternalStore } from "react";
import { canTrackForCategory, subscribeConsent } from "@/lib/tracking-consent";

function useAnalyticsConsent() {
  return useSyncExternalStore(
    subscribeConsent,
    () => canTrackForCategory("analytics"),
    () => false
  );
}

/**
 * Vercel Analytics and Speed Insights only collect on Vercel: their scripts are
 * served from `/_vercel/*`, which 404 on other hosts. Skip rendering them off
 * Vercel so Netlify visitors don't pay for dead requests/console errors. GA4
 * (`GoogleAnalytics`) remains the site-wide analytics source on every host.
 */
const RUNS_ON_VERCEL = Boolean(process.env.NEXT_PUBLIC_VERCEL_ENV);

export default function ConsentGatedAnalytics() {
  const allowed = useAnalyticsConsent();
  if (!RUNS_ON_VERCEL || !allowed) return null;
  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
