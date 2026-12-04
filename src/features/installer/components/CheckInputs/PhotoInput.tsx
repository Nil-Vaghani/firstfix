"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Trash2, AlertTriangle } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf-client";
import { deActions, dePhoto, photoDisplayState } from "@/lib/de";
import { Button } from "@/components/ui/Button";

interface PhotoInputProps {
  photoId: string | null;
  photoStatus: "PENDING" | "UPLOADED" | "CONFIRMED" | "FAILED" | null;
  photoViewUrl: string | null;
  disabled: boolean;
  checkId: string;
  /**
   * False when the photo-storage backend (R2) is not configured.
   * Uploads cannot succeed, so capture/file actions are hidden and an
   * honest German explanation is shown instead. The check stays failing
   * in the verification gate — nothing is faked.
   */
  storageAvailable: boolean;
  onChange: (data: { photoId?: string | null; photoStatus?: "PENDING" | "UPLOADED" | "CONFIRMED" | "FAILED" | null; photoViewUrl?: string | null }) => void;
  /**
   * Reports whether a real client upload operation is currently in flight
   * for this check, so surrounding hints show "uploading" only while true.
   */
  onUploadActiveChange?: (active: boolean) => void;
}

export function PhotoInput({ photoId, photoStatus, photoViewUrl, disabled, checkId, storageAvailable, onChange, onUploadActiveChange }: PhotoInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<{ stream: MediaStream | null }>({ stream: null });
  const [showCameraPreview, setShowCameraPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingPhotoId, setPendingPhotoId] = useState<string | null>(null);
  // After a reload the server supplies photoId + CONFIRMED status but no
  // short-lived view URL; resolve one client-side into local state only
  // (never written back — no spurious server mutation).
  const [fetchedViewUrl, setFetchedViewUrl] = useState<{ photoId: string; url: string } | null>(null);
  const resolvedViewUrl =
    photoViewUrl ?? (fetchedViewUrl?.photoId === photoId ? fetchedViewUrl.url : null);

  useEffect(() => {
    if (photoStatus !== "CONFIRMED" || !photoId || resolvedViewUrl) return;
    let cancelled = false;
    (async () => {
      try {
        const viewResponse = await fetch(`/api/photos/view?photoId=${photoId}`, {
          signal: AbortSignal.timeout(10000),
        });
        const viewData = await viewResponse.json();
        if (!cancelled && viewResponse.ok && viewData.viewUrl) {
          setFetchedViewUrl({ photoId, url: viewData.viewUrl });
        }
      } catch {
        // Preview stays in the honest no-preview state; status is unaffected.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [photoStatus, photoId, resolvedViewUrl]);

  useEffect(() => {
    const camera = cameraRef.current;
    return () => {
      // Clean up camera stream on unmount
      if (camera.stream) {
        camera.stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const cameraSupported =
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia;

  const startCamera = async () => {
    setError(null);
    if (!cameraSupported) {
      setError(dePhoto.cameraUnsupported);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (videoRef.current) {
        cameraRef.current.stream = stream;
        videoRef.current.srcObject = stream;
        setShowCameraPreview(true);
      }
    } catch (err) {
      console.error("Camera access denied:", err);
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotFoundError" || name === "OverconstrainedError") {
        setError(dePhoto.cameraNotFound);
      } else {
        // NotAllowedError, AbortError (user cancelled), SecurityError and
        // anything else: permission-gated, file remains the alternative.
        setError(dePhoto.cameraDenied);
      }
    }
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.videoWidth) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
        if (blob) {
          await uploadPhoto(blob, "photo.jpg");
        } else {
          setError(dePhoto.captureFailed);
        }
      }
    }
  };

  const stopCamera = () => {
    if (cameraRef.current.stream) {
      cameraRef.current.stream.getTracks().forEach((track) => track.stop());
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setShowCameraPreview(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadPhoto(file, file.name);
    }
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const uploadPhoto = async (file: File | Blob, filename: string) => {
    setError(null);
    setUploading(true);
    onUploadActiveChange?.(true);

    let createdPhotoId: string | null = null;
    try {
      // 1. Request upload authorization (CSRF-protected session mutation)
      const authResponse = await fetch("/api/photos/upload-authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await csrfHeaders()) },
        body: JSON.stringify({
          checkId,
          contentType: file.type || "image/jpeg",
          fileSize: file.size,
          filename,
        }),
        signal: AbortSignal.timeout(10000),
      });

      const authData = await authResponse.json();

      if (!authResponse.ok) {
        if (authResponse.status === 503) {
          throw new Error(dePhoto.storageFailed);
        }
        console.error("Upload authorize failed:", authData.error);
        throw new Error(dePhoto.authorizeFailed);
      }

      const { uploadUrl, photoId } = authData;
      createdPhotoId = photoId;
      setPendingPhotoId(photoId);

      // 2. Upload directly to storage via presigned URL
      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type || "image/jpeg",
        },
        signal: AbortSignal.timeout(30000),
      });

      if (!uploadResponse.ok) {
        console.error("Storage upload failed:", uploadResponse.status);
        throw new Error(dePhoto.uploadFailed);
      }

      // 3. Confirm upload (CSRF-protected session mutation)
      const confirmResponse = await fetch("/api/photos/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await csrfHeaders()) },
        body: JSON.stringify({ photoId }),
        signal: AbortSignal.timeout(10000),
      });

      const confirmData = await confirmResponse.json();

      if (!confirmResponse.ok) {
        console.error("Upload confirm failed:", confirmData.error);
        throw new Error(dePhoto.confirmFailed);
      }

      // 4. Fetch view URL (best effort: a missing preview must not undo
      // a confirmed photo — the gate only cares about CONFIRMED status)
      let viewUrl: string | null = null;
      try {
        const viewResponse = await fetch(`/api/photos/view?photoId=${photoId}`, {
          signal: AbortSignal.timeout(10000),
        });
        const viewData = await viewResponse.json();
        if (viewResponse.ok) {
          viewUrl = viewData.viewUrl;
        } else {
          console.error("Photo view URL failed:", viewData.error);
        }
      } catch (viewErr) {
        console.error("Photo view URL failed:", viewErr);
      }

      // Notify parent of successful upload
      onChange({
        photoId: confirmData.photoId,
        photoStatus: "CONFIRMED",
        photoViewUrl: viewUrl,
      });

      setPendingPhotoId(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : dePhoto.uploadFailed;
      if (!(err instanceof Error && (err.message === dePhoto.storageFailed || err.message === dePhoto.authorizeFailed || err.message === dePhoto.uploadFailed || err.message === dePhoto.confirmFailed))) {
        console.error("Photo upload failed:", err);
      }
      setError(message);
      // Clean up pending photo if it was created
      const cleanupId = createdPhotoId ?? pendingPhotoId;
      if (cleanupId) {
        try {
          await fetch(`/api/photos/${cleanupId}`, {
            method: "DELETE",
            headers: await csrfHeaders(),
            signal: AbortSignal.timeout(10000),
          });
        } catch (cleanupErr) {
          console.error("Failed to clean up pending photo:", cleanupErr);
        }
        setPendingPhotoId(null);
      }
    } finally {
      setUploading(false);
      onUploadActiveChange?.(false);
    }
  };

  const removePhoto = async () => {
    if (!photoId) return;

    try {
      const response = await fetch(`/api/photos/${photoId}`, {
        method: "DELETE",
        headers: await csrfHeaders(),
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        const data = await response.json();
        console.error("Photo delete failed:", data.error);
        throw new Error(dePhoto.deleteFailed);
      }

      onChange({ photoId: null, photoStatus: null, photoViewUrl: null });
    } catch (err) {
      console.error("Photo delete failed:", err);
      setError(err instanceof Error ? err.message : dePhoto.deleteFailed);
    }
  };

  // Single derivation shared with unit tests: a server-hydrated PENDING
  // with no upload in flight is "stalled", never "uploading".
  const displayState = photoDisplayState({ photoStatus, uploading, storageAvailable });

  // Display existing photo
  if (displayState === "confirmed") {
    return (
      <div className="space-y-2">
        <div className="relative aspect-square max-w-sm overflow-hidden rounded-lg border border-slate-300 bg-slate-100">
          {resolvedViewUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={resolvedViewUrl}
              alt={dePhoto.confirmedAlt}
              width={800}
              height={800}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-slate-500">
              {dePhoto.confirmedNoPreview}
            </div>
          )}
        </div>
        <Button
          variant="secondary"
          size="field"
          onClick={removePhoto}
          disabled={disabled || uploading}
          className="inline-flex items-center justify-center gap-2"
        >
          <Trash2 className="h-4 w-4" />
          {deActions.removePhoto}
        </Button>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </div>
    );
  }

  // Honest storage-disabled state: uploads cannot succeed, so capture and
  // file actions are hidden instead of failing with a raw exception.
  // Applies to missing, pending and failed photos alike — the check
  // remains failing in the verification gate either way.
  if (displayState === "disabled") {
    return (
      <div className="space-y-2">
        <div className="rounded-xl border border-warning-border bg-warning-bg p-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-200 text-review-amber" aria-hidden="true">
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
            <p className="text-sm font-bold text-review-amber">
              {dePhoto.storageDisabledTitle}
            </p>
          </div>
          <p className="mt-1.5 text-sm text-review-amber leading-relaxed">{dePhoto.storageDisabledBody}</p>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-rework-rose">{error}</p>}
      </div>
    );
  }

  // A real client upload is in flight (never a hydrated server PENDING).
  if (displayState === "uploading") {
    return (
      <div className="space-y-2">
        <div className="rounded-xl border border-warning-border bg-warning-bg p-3.5">
          <p className="text-sm font-semibold text-review-amber">{dePhoto.uploading}</p>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-amber-200" aria-hidden="true">
            <div className="h-full w-1/2 rounded-full bg-review-amber" />
          </div>
          <p className="mt-2 text-sm text-review-amber">{dePhoto.uploadStalled}</p>
        </div>
        {error && <p role="alert" className="text-sm font-medium text-rework-rose">{error}</p>}
      </div>
    );
  }

  // Stale server-side PENDING/UPLOADED with no upload in flight (seed
  // placeholder, interrupted attempt, or reload): honest, with a retry that
  // clears back to the idle upload options. The gate still fails.
  if (displayState === "stalled") {
    return (
      <div className="space-y-2">
        <div className="rounded-xl border border-warning-border bg-warning-bg p-3.5">
          <p className="text-sm font-semibold text-review-amber">{dePhoto.uploadStaleTitle}</p>
          <p className="mt-1 text-sm text-review-amber">{dePhoto.uploadStaleBody}</p>
        </div>
        <Button
          variant="secondary"
          size="field"
          onClick={() => onChange({ photoId: null, photoStatus: null, photoViewUrl: null })}
          disabled={disabled}
        >
          {deActions.retry}
        </Button>
        {error && <p role="alert" className="text-sm font-medium text-rework-rose">{error}</p>}
      </div>
    );
  }

  // Show error state
  if (displayState === "failed") {
    return (
      <div className="space-y-2">
        <div role="alert" className="rounded-xl border border-danger-border bg-danger-bg p-3.5 text-sm text-rework-rose">
          <span className="font-semibold">{dePhoto.failedPrefix}:</span> {error}
        </div>
        <Button
          variant="secondary"
          size="field"
          onClick={() => onChange({ photoId: null, photoStatus: null, photoViewUrl: null })}
          disabled={disabled}
        >
          {deActions.retry}
        </Button>
      </div>
    );
  }

  // No photo yet - show upload options
  return (
    <div className="space-y-2.5">
      <p className="text-sm text-body">{dePhoto.cameraHint}</p>
      {showCameraPreview ? (
        <div className="space-y-2">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            aria-label="Camera preview"
            className="aspect-square w-full rounded-lg border border-slate-300 bg-black"
          />
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex gap-2">
            <Button
              size="field"
              className="flex-1"
              onClick={capturePhoto}
              disabled={disabled || uploading}
            >
              {deActions.takePhoto}
            </Button>
            <Button
              variant="secondary"
              size="field"
              className="flex-1"
              onClick={stopCamera}
              disabled={disabled}
            >
              {deActions.cancel}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          {cameraSupported && (
            <Button
              size="field"
              className="flex-1 inline-flex items-center justify-center gap-2"
              onClick={startCamera}
              disabled={disabled || uploading}
            >
              <Camera className="h-4 w-4" />
              Camera
            </Button>
          )}
          <Button
            variant="secondary"
            size="field"
            className="flex-1 inline-flex items-center justify-center gap-2"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading}
            aria-label="Choose image file"
          >
            <ImageIcon className="h-4 w-4" />
            {deActions.chooseFile}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
            disabled={disabled || uploading}
            tabIndex={-1}
            aria-hidden="true"
          />
        </div>
      )}

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  );
}
