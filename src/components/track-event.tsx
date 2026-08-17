"use client";

import { useEffect } from "react";

export function TrackEvent({ eventName, entityType, entityId }: { eventName: string; entityType: string; entityId: string }) {
  useEffect(() => {
    void fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventName, entityType, entityId }),
    });
  }, [eventName, entityType, entityId]);
  return null;
}
