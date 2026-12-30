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
    window.addEventListener("qlearn-auth-changed", ping);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("qlearn-auth-changed", ping);
    };
  }, []);

  useEffect(() => {
    const track = () => {
      const consent = getCookieConsent();
      if (!consent || !consent.analytics) return;
      api.trackAnalytics("page_view", pathname || "/").catch(() => undefined);
    };
    track();
    window.addEventListener("qlearn-consent-changed", track);
    return () => window.removeEventListener("qlearn-consent-changed", track);
  }, [pathname]);

  return null;
}
