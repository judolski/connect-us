"use client";

import React, { useRef } from "react";
import { X, Upload, RotateCcw, Check, Sparkles, Image as ImageIcon } from "lucide-react";
import { toast } from "@/components/ui/Toast";

export interface WallpaperOption {
  id: string;
  name: string;
  type: "gradient" | "pattern" | "image";
  value: string;
  preview: string; // CSS style or image url for preview tile
}

export const PRESET_WALLPAPERS: WallpaperOption[] = [
  {
    id: "midnight",
    name: "Midnight Nebula",
    type: "gradient",
    value: "radial-gradient(circle at 50% 30%, #1e1b4b 0%, #0f172a 60%, #020617 100%)",
    preview: "radial-gradient(circle at 50% 30%, #1e1b4b 0%, #0f172a 60%, #020617 100%)",
  },
  {
    id: "sunset",
    name: "Sunset Glow",
    type: "gradient",
    value: "linear-gradient(135deg, #312e81 0%, #581c87 50%, #831843 100%)",
    preview: "linear-gradient(135deg, #312e81 0%, #581c87 50%, #831843 100%)",
  },
  {
    id: "ocean",
    name: "Ocean Breeze",
    type: "gradient",
    value: "linear-gradient(135deg, #0c4a6e 0%, #075985 50%, #0f172a 100%)",
    preview: "linear-gradient(135deg, #0c4a6e 0%, #075985 50%, #0f172a 100%)",
  },
  {
    id: "emerald",
    name: "Emerald Depths",
    type: "gradient",
    value: "linear-gradient(135deg, #064e3b 0%, #065f46 50%, #022c22 100%)",
    preview: "linear-gradient(135deg, #064e3b 0%, #065f46 50%, #022c22 100%)",
  },
  {
    id: "violet-mesh",
    name: "Violet Mesh",
    type: "gradient",
    value: "linear-gradient(135deg, #4338ca 0%, #6d28d9 50%, #1e1b4b 100%)",
    preview: "linear-gradient(135deg, #4338ca 0%, #6d28d9 50%, #1e1b4b 100%)",
  },
  {
    id: "doodle-dots",
    name: "Constellation Dots",
    type: "pattern",
    value: "radial-gradient(rgba(99, 102, 241, 0.25) 1.5px, transparent 1.5px), radial-gradient(rgba(139, 92, 246, 0.2) 1.5px, #0f172a 1.5px)",
    preview: "radial-gradient(rgba(99, 102, 241, 0.4) 1.5px, transparent 1.5px), radial-gradient(rgba(139, 92, 246, 0.3) 1.5px, #0f172a 1.5px)",
  },
];

interface ChatWallpaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWallpaper: string | null;
  onSelectWallpaper: (val: string | null) => void;
  contactName?: string;
}

export const ChatWallpaperModal: React.FC<ChatWallpaperModalProps> = ({
  isOpen,
  onClose,
  currentWallpaper,
  onSelectWallpaper,
  contactName,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleCustomFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error("Image must be smaller than 8MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      if (result) {
        onSelectWallpaper(result);
        toast.success("Custom wallpaper applied");
        onClose();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleResetDefault = () => {
    onSelectWallpaper(null);
    toast.success("Returned to default wallpaper");
    onClose();
  };

  const isCustomImage =
    !!currentWallpaper &&
    !PRESET_WALLPAPERS.some((p) => p.value === currentWallpaper);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden pb-safe flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                Chat Wallpaper
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize background for chat with {contactName || "this contact"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
            aria-label="Close wallpaper settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Action buttons: Custom upload + Reset to default */}
          <div className="grid grid-cols-2 gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleCustomFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-xs"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Photo</span>
            </button>

            <button
              type="button"
              onClick={handleResetDefault}
              className="flex items-center justify-center gap-2 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs sm:text-sm font-semibold transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Default</span>
            </button>
          </div>

          {/* Current Custom Wallpaper Preview if active */}
          {isCustomImage && (
            <div className="p-3 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-xl bg-cover bg-center border border-indigo-300 dark:border-indigo-700 shrink-0 shadow-xs"
                  style={{ backgroundImage: `url(${currentWallpaper})` }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Custom Photo Active
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Currently set as this chat&apos;s background
                  </div>
                </div>
              </div>
              <div className="p-1 rounded-full bg-indigo-600 text-white shrink-0">
                <Check className="w-3.5 h-3.5" />
              </div>
            </div>
          )}

          {/* Preset Wallpapers Grid */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              Curated Presets
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {/* Default Clean Tile */}
              <button
                type="button"
                onClick={handleResetDefault}
                className={`relative h-28 rounded-2xl border-2 transition-all overflow-hidden flex flex-col justify-end p-2.5 text-left cursor-pointer group bg-slate-50 dark:bg-slate-800/80 ${
                  !currentWallpaper
                    ? "border-indigo-600 ring-2 ring-indigo-500/20"
                    : "border-slate-200 dark:border-slate-700 hover:border-slate-400"
                }`}
              >
                <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                  <ImageIcon className="w-6 h-6 opacity-40 group-hover:scale-110 transition-transform" />
                </div>
                {!currentWallpaper && (
                  <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </div>
                )}
                <span className="relative z-10 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Default Clean
                </span>
              </button>

              {/* Preset Tiles */}
              {PRESET_WALLPAPERS.map((preset) => {
                const isSelected = currentWallpaper === preset.value;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onSelectWallpaper(preset.value);
                      toast.success(`Applied ${preset.name}`);
                      onClose();
                    }}
                    className={`relative h-28 rounded-2xl border-2 transition-all overflow-hidden flex flex-col justify-end p-2.5 text-left cursor-pointer shadow-xs ${
                      isSelected
                        ? "border-indigo-500 ring-2 ring-indigo-500/30"
                        : "border-transparent hover:border-white/50"
                    }`}
                    style={{
                      background: preset.preview,
                      backgroundSize:
                        preset.type === "pattern" ? "20px 20px" : undefined,
                    }}
                  >
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                    <span className="relative z-10 text-xs font-semibold text-white drop-shadow-sm">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
