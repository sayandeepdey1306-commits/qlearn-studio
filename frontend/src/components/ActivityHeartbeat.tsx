"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { api, getStoredUser } from "@/lib/api";
import { getCookieConsent } from "@/components/CookieConsent";

const HEARTBEAT_INTERVAL_MS = 120_000; // Once every 2 minutes (never every second)

export default function ActivityHeartbeat() {
  const pathname = usePathname();

  useEffect(() => {
    const ping = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (!getStoredUser()) return;
      api.sendHeartbeat().catch(() => undefined);
    };

    ping();
    const id = window.setInterval(ping, HEARTBEAT_INTERVAL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    const consent = getCookieConsent();
    if (!consent || !consent.analytics) return;
    api.trackAnalytics("page_view", pathname || "/").catch(() => undefined);
  }, [pathname]);

  return null;
}
