"use client";

import { useEffect, useRef, useState } from "react";
import { csrfHeaders } from "@/lib/csrf-client";

interface PhotoInputProps {
  photoId: string | null;
  photoStatus: "PENDING" | "UPLOADED" | "CONFIRMED" | "FAILED" | null;
  photoViewUrl: string | null;
  disabled: boolean;
  checkId: string;
  onChange: (data: { photoId?: string | null; photoStatus?: "PENDING" | "UPLOADED" | "CONFIRMED" | "FAILED" | null; photoViewUrl?: string | null }) => void;
}

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export function PhotoInput({ photoId, photoStatus, photoViewUrl, disabled, checkId, onChange }: PhotoInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<{ stream: MediaStream | null }>({ stream: null });
  const [showCameraPreview, setShowCameraPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pendingPhotoId, setPendingPhotoId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      // Clean up camera stream on unmount
      if (cameraRef.current.stream) {
        cameraRef.current.stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startCamera = async () => {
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
      alert("Kamerazugriff nicht möglich. Bitte Datei auswählen.");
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
          setError("Failed to capture photo");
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
    setUploadProgress(0);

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
      });

      const authData = await authResponse.json();

      if (!authResponse.ok) {
        throw new Error(authData.error || "Failed to authorize upload");
      }

      const { uploadUrl, objectKey, photoId, expiresAt } = authData;
      setPendingPhotoId(photoId);

      // 2. Upload directly to R2 via presigned URL
      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type || "image/jpeg",
        },
      });

      if (!uploadResponse.ok) {
        throw new Error("Upload to storage failed");
      }

      setUploadProgress(100);

      // 3. Confirm upload (CSRF-protected session mutation)
      const confirmResponse = await fetch("/api/photos/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await csrfHeaders()) },
        body: JSON.stringify({ photoId }),
      });

      const confirmData = await confirmResponse.json();

      if (!confirmResponse.ok) {
        throw new Error(confirmData.error || "Failed to confirm upload");
      }

      // 4. Fetch view URL
      const viewResponse = await fetch(`/api/photos/view?photoId=${photoId}`);
      const viewData = await viewResponse.json();

      if (!viewResponse.ok) {
        throw new Error("Failed to get view URL");
      }

      // Notify parent of successful upload
      onChange({
        photoId: confirmData.photoId,
        photoStatus: "CONFIRMED",
        photoViewUrl: viewData.viewUrl,
      });

      setPendingPhotoId(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setError(message);
      // Clean up pending photo if it was created
      if (pendingPhotoId) {
        try {
          await fetch(`/api/photos/${pendingPhotoId}`, { method: "DELETE", headers: await csrfHeaders() });
        } catch {}
        setPendingPhotoId(null);
      }
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const removePhoto = async () => {
    if (!photoId) return;

    try {
      const response = await fetch(`/api/photos/${photoId}`, {
        method: "DELETE",
        headers: await csrfHeaders(),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete photo");
      }

      onChange({ photoId: null, photoStatus: null, photoViewUrl: null });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete photo");
    }
  };

  const getViewUrl = () => {
    // For demo placeholder photos
    if (photoViewUrl) return photoViewUrl;
    return null;
  };

  const isPending = photoStatus === "PENDING" || photoStatus === "UPLOADED";
  const isConfirmed = photoStatus === "CONFIRMED";
  const hasError = photoStatus === "FAILED";

  // Display existing photo
  if (isConfirmed) {
    const viewUrl = getViewUrl();
    return (
      <div className="space-y-2">
        <div className="relative aspect-square max-w-sm overflow-hidden rounded-lg border border-slate-300 bg-slate-100">
          {viewUrl ? (
            <img
              src={viewUrl}
              alt="Uploaded photo"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-slate-400">
              Photo confirmed
            </div>
          )}
        </div>
        <button
          onClick={removePhoto}
          disabled={disabled || uploading}
          className="rounded bg-red-600 px-3 py-1 text-sm font-medium text-white hover:bg-red-700 disabled:bg-slate-300"
        >
          Foto entfernen
        </button>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  // Show upload progress for pending uploads
  if (isPending) {
    return (
      <div className="space-y-2">
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-amber-800">Hochladen...</span>
            <span className="text-amber-700">{uploadProgress}%</span>
          </div>
          <div className="mt-2 h-2 bg-amber-100 rounded-full overflow-hidden">
            <div className="h-full bg-amber-500 transition-all" style={{ width: `${uploadProgress}%` }} />
          </div>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  // Show error state
  if (hasError) {
    return (
      <div className="space-y-2">
        <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Upload fehlgeschlagen: {error}
        </div>
        <button
          onClick={() => onChange({ photoId: null, photoStatus: null, photoViewUrl: null })}
          disabled={disabled}
          className="rounded bg-slate-600 px-3 py-1 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-300"
        >
          Zurücksetzen
        </button>
      </div>
    );
  }

  // No photo yet - show upload options
  return (
    <div className="space-y-2">
      {showCameraPreview ? (
        <div className="space-y-2">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="aspect-square w-full rounded-lg border border-slate-300 bg-black"
          />
          <canvas ref={canvasRef} className="hidden" />
          <div className="flex gap-2">
            <button
              onClick={capturePhoto}
              disabled={disabled || uploading}
              className="flex-1 rounded bg-green-600 px-3 py-1 font-medium text-white hover:bg-green-700 disabled:bg-slate-300"
            >
              Foto machen
            </button>
            <button
              onClick={stopCamera}
              disabled={disabled}
              className="flex-1 rounded bg-slate-600 px-3 py-1 font-medium text-white hover:bg-slate-700"
            >
              Abbrechen
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button
            onClick={startCamera}
            disabled={disabled || uploading}
            className="flex-1 rounded bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 disabled:bg-slate-300"
          >
            📷 Kamera
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || uploading}
            className="flex-1 rounded bg-slate-600 px-3 py-1 font-medium text-white hover:bg-slate-700 disabled:bg-slate-300"
          >
            📁 Datei
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
            disabled={disabled || uploading}
          />
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}