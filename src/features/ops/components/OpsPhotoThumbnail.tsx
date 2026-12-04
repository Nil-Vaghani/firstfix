"use client";

import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";

export function OpsPhotoThumbnail({
  photoId,
  photoStatus,
  storageAvailable,
  alt,
}: {
  photoId: string | null;
  photoStatus: string | null | undefined;
  storageAvailable: boolean;
  alt: string;
}) {
  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const canFetch = storageAvailable && Boolean(photoId) && photoStatus === "CONFIRMED";

  useEffect(() => {
    if (!canFetch || !photoId) return;
    let cancelled = false;
    fetch(`/api/photos/view?photoId=${encodeURIComponent(photoId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.viewUrl) setViewUrl(data.viewUrl);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [canFetch, photoId]);

  if (!canFetch || failed || !viewUrl) {
    return (
      <div className="no-print inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-hairline bg-surface-subtle px-2.5 text-xs text-body">
        <ImageOff className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        <span>Preview unavailable</span>
      </div>
    );
  }

  return (
    <div className="no-print shrink-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={viewUrl}
        alt={alt}
        width={56}
        height={40}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-10 w-14 rounded-lg border border-border-hairline object-cover"
      />
    </div>
  );
}
