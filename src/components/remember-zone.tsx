"use client";

import { useEffect } from "react";

/** Tells the server which time zone the learner is in, so that a day ends at their midnight. */
export function RememberZone() {
  useEffect(() => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    document.cookie = `zone=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  return null;
}
