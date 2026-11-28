'use client';

/**
 * File upload input component with drag-and-drop support
 */

import React, { useCallback } from 'react';
import { useDragDropUpload, UseFileUploadOptions } from '@/hooks/useFileUpload';
import { selectFiles, formatFileSize } from '@/lib/uploadHandler';
import { Button } from './ui/Button';
import { Spinner } from './ui/Spinner';
import { AlertCircle, Upload, FileIcon, X } from 'lucide-react';

export interface FileUploadInputProps extends UseFileUploadOptions {
  accept?: string;
  multiple?: boolean;
  onFileSelect?: (file: File) => void;
  onFilesSelect?: (files: File[]) => void;
  variant?: 'default' | 'compact' | 'minimal';
  label?: string;
  description?: string;
  disabled?: boolean;
}

/**
 * File upload input with drag-drop support
 */
export const FileUploadInput: React.FC<FileUploadInputProps> = ({
  accept = 'image/*',
  multiple = false,
  onFileSelect,
  onFilesSelect,
  variant = 'default',
  label = 'Upload File',
  description,
  disabled = false,
  ...uploadOptions
}) => {
  const {
    isDragging,
    isLoading,
    progress,
    error,
    file,
    result,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    uploadFile,
    reset,
  } = useDragDropUpload(uploadOptions);

  const handleClick = useCallback(async () => {
    try {
      const files = await selectFiles({ accept, multiple });
      if (files.length > 0) {
        if (multiple && onFilesSelect) {
          onFilesSelect(files);
          for (const f of files) {
            await uploadFile(f);
          }
        } else if (files.length > 0) {
          onFileSelect?.(files[0]);
          await uploadFile(files[0]);
        }
      }
    } catch (err) {
      console.error('File selection error:', err);
    }
  }, [accept, multiple, uploadFile, onFileSelect, onFilesSelect]);

  const handleInputChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length > 0) {
        if (multiple && onFilesSelect) {
          onFilesSelect(files);
          for (const f of files) {
            await uploadFile(f);
          }
        } else if (files.length > 0) {
          onFileSelect?.(files[0]);
          await uploadFile(files[0]);
        }
      }
    },
    [multiple, uploadFile, onFileSelect, onFilesSelect]
  );

  if (variant === 'minimal') {
    return (
      <div className="flex flex-col gap-2">
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleInputChange}
          disabled={disabled || isLoading}
          className="hidden"
          id="file-upload-minimal"
        />
        <label
          htmlFor="file-upload-minimal"
          className="cursor-pointer text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
        >
          Choose file
        </label>
        {progress > 0 && progress < 100 && (
          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded h-1">
            <div
              className="bg-indigo-600 dark:bg-indigo-500 h-1 rounded transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
        {error && (
          <p className="text-sm text-red-600 dark:text-red-400">
            {error.message}
          </p>
        )}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="flex flex-col gap-3">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`p-4 border-2 border-dashed rounded-lg transition-colors ${
            isDragging
              ? 'border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-slate-700'
              : 'border-slate-300 dark:border-slate-600'
          } ${isLoading ? 'opacity-50' : ''}`}
        >
          <input
            type="file"
            accept={accept}
            multiple={multiple}
            onChange={handleInputChange}
            disabled={disabled || isLoading}
            className="hidden"
            id="file-upload-compact"
          />
          <label
            htmlFor="file-upload-compact"
            className="flex items-center justify-between gap-2 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              {isLoading ? (
                <Spinner size="sm" />
              ) : (
                <Upload className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              )}
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isLoading
                  ? `Uploading... ${progress}%`
                  : 'Click to upload or drag & drop'}
              </span>
            </div>
          </label>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-sm text-red-700 dark:text-red-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error.message}</span>
          </div>
        )}

        {result && (
          <div className="flex items-center justify-between p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded">
            <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
              <FileIcon className="w-4 h-4" />
              <span>{result.name}</span>
            </div>
            <button
              onClick={reset}
              className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Default variant
  return (
    <div className="flex flex-col gap-4 w-full">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-lg p-8 transition-all ${
          isDragging
            ? 'border-indigo-600 bg-indigo-50 dark:border-indigo-400 dark:bg-slate-700'
            : 'border-slate-300 dark:border-slate-600'
        } ${isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleInputChange}
          disabled={disabled || isLoading}
          className="hidden"
          id="file-upload"
        />

        <label
          htmlFor="file-upload"
          className="flex flex-col items-center justify-center gap-3 cursor-pointer w-full"
        >
          {isLoading ? (
            <>
              <Spinner />
              <div className="flex flex-col items-center gap-1">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Uploading...
                </p>
                <div className="w-48 bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-indigo-600 to-indigo-400 h-full transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {progress}%
                </p>
              </div>
            </>
          ) : (
            <>
              <Upload className="w-12 h-12 text-indigo-600 dark:text-indigo-400" />
              <div className="text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {label}
                </p>
                {description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {description}
                  </p>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                  or drag and drop
                </p>
              </div>
            </>
          )}
        </label>
      </div>

      {error && (
        <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-900 dark:text-red-200">
              Upload failed
            </p>
            <p className="text-sm text-red-700 dark:text-red-300 mt-1">
              {error.message}
            </p>
          </div>
        </div>
      )}

      {result && (
        <div className="flex items-center justify-between p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-emerald-900 dark:text-emerald-200">
              Upload successful
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              {result.name} ({formatFileSize(result.size)})
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={reset}
            className="text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            Clear
          </Button>
        </div>
      )}
    </div>
  );
};

export default FileUploadInput;
