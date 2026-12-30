"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface PublicAnnouncement {
  id: string;
  title: string;
  content: string;
  category: string;
  priority: number;
}

export default function AnnouncementBar() {
  const [items, setItems] = useState<PublicAnnouncement[]>([]);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    const load = (resetDismiss = false) => {
      api
        .getAnnouncements()
        .then((res) => {
          if (active && Array.isArray(res.announcements)) {
            setItems(res.announcements);
            if (resetDismiss) setDismissed(false);
          }
        })
        .catch(() => {
          // Silent failure: never show fake announcements
        });
    };
    load();
    const onChanged = () => load(true);
    window.addEventListener("qlearn-announcements-changed", onChanged);
    return () => {
      active = false;
      window.removeEventListener("qlearn-announcements-changed", onChanged);
    };
  }, []);

  // Strict real-data rule: render nothing when zero live announcements exist
  if (dismissed || items.length === 0) return null;

  const display = items.length > 1 ? [...items, ...items] : items;

  return (
    <div
      role="region"
      aria-label="Platform announcements"
      className="qlearn-marquee-container relative flex items-center justify-between gap-3 border-b border-highlight-line bg-highlight px-4 py-1.5 text-xs text-highlight-ink"
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        {items.length === 1 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-highlight-line bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
              {items[0].category}
            </span>
            <strong className="font-semibold">{items[0].title}:</strong>
            <span>{items[0].content}</span>
          </div>
        ) : (
          <div className="qlearn-marquee-track items-center gap-10 whitespace-nowrap">
            {display.map((a, idx) => (
              <span key={`${a.id}-${idx}`} className="inline-flex items-center gap-2">
                <span className="rounded border border-highlight-line bg-surface px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                  {a.category}
                </span>
                <strong className="font-semibold">{a.title}:</strong>
                <span>{a.content}</span>
              </span>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="shrink-0 rounded border border-highlight-line bg-surface px-2 py-0.5 text-[11px] font-medium text-highlight-ink hover:bg-subtle"
        aria-label="Dismiss announcements"
      >
        Dismiss
      </button>
    </div>
  );
}
