"use client";

import { useEffect, useRef, useState } from "react";

interface PhotoInputProps {
  photoData: string | null;
  disabled: boolean;
  onChange: (data: string | null) => void;
}

/**
 * Input component for photo capture (reference photos).
 * Captures image from device camera or file upload and converts to data URL.
 */
export function PhotoInput({ photoData, disabled, onChange }: PhotoInputProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<{ stream: MediaStream | null }>({ stream: null });
  const [showCameraPreview, setShowCameraPreview] = useState(false);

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

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.videoWidth) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        const imageData = canvas.toDataURL("image/jpeg", 0.8);
        onChange(imageData);
        stopCamera();
      }
    }
  };

  const stopCamera = () => {
    if (cameraRef.current.stream) {
      cameraRef.current.stream.getTracks().forEach((track) => track.stop());
      cameraRef.current.stream = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setShowCameraPreview(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const imageData = event.target?.result as string;
        onChange(imageData);
      };
      reader.readAsDataURL(file);
    }
  };

  if (photoData) {
    return (
      <div className="space-y-2">
        <div className="relative aspect-square max-w-sm overflow-hidden rounded-lg border border-slate-300 bg-slate-100">
          <img
            src={photoData}
            alt="Captured photo"
            className="h-full w-full object-cover"
          />
        </div>
        <button
          onClick={() => onChange(null)}
          disabled={disabled}
          className="rounded bg-red-600 px-3 py-1 text-sm font-medium text-white hover:bg-red-700 disabled:bg-slate-300"
        >
          Foto ersetzen
        </button>
      </div>
    );
  }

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
              className="flex-1 rounded bg-green-600 px-3 py-1 font-medium text-white hover:bg-green-700"
            >
              Foto machen
            </button>
            <button
              onClick={stopCamera}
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
            disabled={disabled}
            className="flex-1 rounded bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 disabled:bg-slate-300"
          >
            📷 Kamera
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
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
          />
        </div>
      )}
    </div>
  );
}
