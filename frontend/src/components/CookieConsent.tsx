"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export const COOKIE_CONSENT_KEY = "qlearn-cookie-consent-v1";

export interface CookieConsentState {
  essential: true;
  analytics: boolean;
  updated_at: string;
}

export function getCookieConsent(): CookieConsentState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CookieConsentState;
  } catch {
    return null;
  }
}

export function CookiePreferencesButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("qlearn-open-cookie-prefs"))}
      className="hover:text-accent"
    >
      Cookie Preferences
    </button>
  );
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const existing = getCookieConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setAnalyticsEnabled(Boolean(existing.analytics));
    }
    const onOpen = () => {
      const current = getCookieConsent();
      setAnalyticsEnabled(Boolean(current?.analytics));
      setShowPrefs(true);
      setVisible(true);
    };
    window.addEventListener("qlearn-open-cookie-prefs", onOpen);
    return () => window.removeEventListener("qlearn-open-cookie-prefs", onOpen);
  }, []);

  const save = (analytics: boolean) => {
    const state: CookieConsentState = {
      essential: true,
      analytics,
      updated_at: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(state));
      window.dispatchEvent(new Event("qlearn-consent-changed"));
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-2xl rounded-lg border border-line-strong bg-surface p-4 shadow-lg"
    >
      <div className="space-y-2.5">
        <div className="space-y-1">
          <p className="font-serif text-sm font-semibold text-ink">Cookie Preferences</p>
          <p className="text-xs leading-relaxed text-ink-muted">
            QLearn AI uses an essential HttpOnly session cookie for authentication and security. Optional non-identifying usage analytics only run if you accept them. Read our{" "}
            <Link href="/privacy" className="font-medium text-accent underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        {showPrefs && (
          <div className="space-y-2 rounded-md border border-line bg-subtle p-3 text-xs">
            <label className="flex items-start justify-between gap-3">
              <span>
                <strong className="text-ink">Essential cookies</strong>
                <span className="block text-ink-subtle">Required for sign-in sessions and CSRF protection.</span>
              </span>
              <input type="checkbox" checked disabled className="mt-1 accent-accent" />
            </label>
            <label className="flex items-start justify-between gap-3">
              <span>
                <strong className="text-ink">Optional usage analytics</strong>
                <span className="block text-ink-subtle">Counts aggregate feature visits without storing IP addresses or emails.</span>
              </span>
              <input
                type="checkbox"
                checked={analyticsEnabled}
                onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                className="mt-1 accent-accent"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowPrefs((v) => !v)}
            className="sci-btn-secondary px-3 py-1.5 text-xs"
          >
            {showPrefs ? "Hide preferences" : "Preferences"}
          </button>
          <button
            type="button"
            onClick={() => save(false)}
            className="sci-btn-secondary px-3 py-1.5 text-xs"
          >
            Reject optional
          </button>
          {showPrefs ? (
            <button
              type="button"
              onClick={() => save(analyticsEnabled)}
              className="sci-btn-primary px-3 py-1.5 text-xs"
            >
              Save choices
            </button>
          ) : (
            <button
              type="button"
              onClick={() => save(true)}
              className="sci-btn-primary px-3 py-1.5 text-xs"
            >
              Accept all
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
