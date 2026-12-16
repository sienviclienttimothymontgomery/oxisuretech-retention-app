"use client";

import React, { useEffect, useRef, Suspense } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { trackPageView } from "@/utils/ga";

function RoutePageViewTracker({ measurementId }: { measurementId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isInitialLoad = useRef(true);

  useEffect(() => {
    if (!measurementId || !pathname) return;
    if (isInitialLoad.current) {
      // Initial page_view is sent by gtag('config', ...) once the script loads
      isInitialLoad.current = false;
      return;
    }
    const query = searchParams?.toString();
    const url = query ? `${pathname}?${query}` : pathname;
    trackPageView(url);
  }, [measurementId, pathname, searchParams]);

  return null;
}

export default function GoogleAnalytics({
  measurementId,
  secondaryMeasurementId,
}: {
  measurementId?: string;
  secondaryMeasurementId?: string;
}) {
  const ids = Array.from(
    new Set(
      [measurementId, secondaryMeasurementId]
        .flatMap((v) => (v ? v.split(",") : []))
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );

  if (ids.length === 0) return null;

  const primaryId = ids[0];
  const configCalls = ids
    .map((id) => `gtag('config', '${id}', { send_page_view: true });`)
    .join("\n          ");

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${primaryId}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          ${configCalls}
        `}
      </Script>
      <Suspense fallback={null}>
        <RoutePageViewTracker measurementId={primaryId} />
      </Suspense>
    </>
  );
}
