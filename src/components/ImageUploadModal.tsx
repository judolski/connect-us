'use client';

/**
 * Image upload modal component
 * Allows users to upload and preview images with cropping options
 */

import React, { useState, useCallback, useRef } from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { FileUploadInput } from './FileUploadInput';
import { Spinner } from './ui/Spinner';
import { useFileUpload } from '@/hooks/useFileUpload';
import { X, RotateCcw, Download, AlertCircle } from 'lucide-react';

export interface ImageUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpload: (base64: string, file: File) => Promise<void>;
  title?: string;
  description?: string;
  maxSize?: number;
  aspectRatio?: number; // e.g., 1 for square, 16/9 for widescreen
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Image upload modal with preview and cropping
 */
export const ImageUploadModal: React.FC<ImageUploadModalProps> = ({
  isOpen,
  onClose,
  onUpload,
  title = 'Upload Image',
  description = 'Choose an image to upload',
  maxSize = 5 * 1024 * 1024,
  aspectRatio,
  size = 'md',
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rotation, setRotation] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { uploadImage } = useFileUpload({
    maxSize,
    compress: true,
    showToast: false,
  });

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    setError(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target?.result as string);
    };
    reader.onerror = () => {
      setError('Failed to read file');
    };
    reader.readAsDataURL(file);
  }, []);

  const handleRotate = useCallback(() => {
    setRotation((prev) => (prev + 90) % 360);
  }, []);

  const handleReset = useCallback(() => {
    setPreviewUrl(null);
    setSelectedFile(null);
    setRotation(0);
    setError(null);
  }, []);

  const handleConfirm = useCallback(async () => {
    if (!selectedFile || !previewUrl) {
      setError('No image selected');
      return;
    }

    try {
      setIsUploading(true);
      setError(null);

      // If rotation is applied, create a rotated canvas
      let finalBase64 = previewUrl;

      if (rotation !== 0) {
        const img = new Image();
        img.onload = async () => {
          const canvas = canvasRef.current;
          if (!canvas) return;

          const rad = (rotation * Math.PI) / 180;
          const sin = Math.sin(rad);
          const cos = Math.cos(rad);

          canvas.width = Math.abs(img.width * cos) + Math.abs(img.height * sin);
          canvas.height =
            Math.abs(img.width * sin) + Math.abs(img.height * cos);

          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          ctx.translate(canvas.width / 2, canvas.height / 2);
          ctx.rotate(rad);
          ctx.drawImage(img, -img.width / 2, -img.height / 2);

          finalBase64 = canvas.toDataURL(selectedFile.type);

          try {
            await onUpload(finalBase64, selectedFile);
            handleReset();
            onClose();
          } catch (err) {
            setError((err as Error).message);
            setIsUploading(false);
          }
        };
        img.onerror = () => {
          setError('Failed to process image');
          setIsUploading(false);
        };
        img.src = previewUrl;
      } else {
        try {
          await onUpload(previewUrl, selectedFile);
          handleReset();
          onClose();
        } catch (err) {
          setError((err as Error).message);
          setIsUploading(false);
        }
      }
    } catch (err) {
      setError((err as Error).message);
      setIsUploading(false);
    }
  }, [selectedFile, previewUrl, rotation, onUpload, onClose, handleReset]);

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={size}>
      <div className="flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
            {description && (
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                {description}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex flex-col gap-4">
          {!previewUrl ? (
            <FileUploadInput
              accept="image/*"
              onFileSelect={handleFileSelect}
              variant="compact"
              label="Select Image"
              description="JPG, PNG, WebP or GIF (max 5MB)"
              maxSize={maxSize}
              compress={true}
              showToast={false}
            />
          ) : (
            <div className="flex flex-col gap-4">
              {/* Preview */}
              <div className="bg-slate-100 dark:bg-slate-800 rounded-lg overflow-hidden p-4">
                <div
                  className="flex items-center justify-center"
                  style={{
                    aspectRatio: aspectRatio ? `${aspectRatio} / 1` : 'auto',
                    maxHeight: '300px',
                  }}
                >
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="max-w-full max-h-full object-contain"
                    style={{
                      transform: `rotate(${rotation}deg)`,
                      transition: 'transform 0.2s ease-in-out',
                    }}
                  />
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRotate}
                  disabled={isUploading}
                  className="flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rotate {rotation}°
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleReset}
                  disabled={isUploading}
                  className="flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </Button>
              </div>

              {/* File info */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded text-sm text-slate-600 dark:text-slate-400">
                <p className="font-medium text-slate-900 dark:text-white">
                  {selectedFile?.name}
                </p>
                <p className="text-xs mt-1">
                  Size: {(selectedFile?.size || 0) / 1024 / 1024 < 1
                    ? ((selectedFile?.size || 0) / 1024).toFixed(1) + ' KB'
                    : ((selectedFile?.size || 0) / 1024 / 1024).toFixed(2) + ' MB'}
                </p>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-900 dark:text-red-200">
                  Error
                </p>
                <p className="text-sm text-red-700 dark:text-red-300">
                  {error}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isUploading}
            className="flex-1"
          >
            Cancel
          </Button>
          <Button
            onClick={previewUrl ? handleConfirm : undefined}
            disabled={!previewUrl || isUploading}
            className="flex-1 flex items-center justify-center gap-2"
          >
            {isUploading ? (
              <>
                <Spinner size="sm" className="text-white" />
                Uploading...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Upload
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Hidden canvas for image rotation */}
      <canvas ref={canvasRef} className="hidden" />
    </Modal>
  );
};

export default ImageUploadModal;
