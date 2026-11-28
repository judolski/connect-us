"use client";

import React, { useEffect, useState } from "react";
import { X, Download, ZoomIn, ZoomOut, User } from "lucide-react";

interface ImageLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl?: string | null;
  title?: string;
  subtitle?: string;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  isOpen,
  onClose,
  imageUrl,
  title,
  subtitle,
}) => {
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsZoomed(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title || "View image"}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="w-full max-w-4xl mx-auto flex items-center justify-between z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 text-white min-w-0">
          <div className="w-10 h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
            <User className="w-5 h-5 text-indigo-300" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold truncate">
              {title || "Profile Picture"}
            </h3>
            {subtitle && (
              <p className="text-xs text-white/70 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Zoom Button */}
          <button
            type="button"
            onClick={() => setIsZoomed((prev) => !prev)}
            className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label={isZoomed ? "Zoom out" : "Zoom in"}
            title={isZoomed ? "Zoom out" : "Zoom in"}
          >
            {isZoomed ? (
              <ZoomOut className="w-4 h-4" />
            ) : (
              <ZoomIn className="w-4 h-4" />
            )}
          </button>

          {/* Download Button */}
          <a
            href={imageUrl}
            download={`${(title || "profile-picture").toLowerCase().replace(/\s+/g, "-")}.jpg`}
            target="_blank"
            rel="noopener noreferrer"
            className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Download image"
            title="Download image"
          >
            <Download className="w-4 h-4" />
          </a>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            aria-label="Close image viewer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Image Viewport */}
      <div
        className="flex-1 flex items-center justify-center overflow-auto p-2"
        onClick={onClose}
      >
        <div
          className={`transition-transform duration-300 ${
            isZoomed ? "scale-125 cursor-zoom-out" : "cursor-zoom-in"
          }`}
          onClick={(e) => {
            e.stopPropagation();
            setIsZoomed((prev) => !prev);
          }}
        >
          <img
            src={imageUrl}
            alt={title || "Profile picture"}
            className="max-h-[75vh] max-w-[90vw] sm:max-w-[80vw] object-contain rounded-2xl shadow-2xl border border-white/10 select-none"
          />
        </div>
      </div>

      {/* Bottom Hint */}
      <div className="text-center text-xs text-white/60 pointer-events-none select-none">
        Click image to {isZoomed ? "zoom out" : "zoom in"} • Click outside to close
      </div>
    </div>
  );
};
