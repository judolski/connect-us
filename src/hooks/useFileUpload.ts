/**
 * File upload hook
 * Manages file upload state, progress, and error handling
 */

import { useState, useCallback, useRef } from "react";
import {
  handleImageUpload,
  handleFileUpload,
  handleMultipleUploads,
  validateFile,
  UploadOptions,
  UploadResult,
} from "@/lib/uploadHandler";
import { useErrorHandler } from "./useErrorHandler";
import { logger } from "@/lib/logger";
import { toast } from "sonner";
import api from "@/lib/axios";

export interface UseFileUploadOptions extends UploadOptions {
  onSuccess?: (result: UploadResult | UploadResult[]) => void;
  onError?: (error: Error) => void;
  showToast?: boolean;
}

export interface UseFileUploadState {
  isLoading: boolean;
  progress: number;
  error: Error | null;
  file: File | null;
  result: UploadResult | null;
}

/**
 * Hook for single file upload
 */
export const useFileUpload = (options: UseFileUploadOptions = {}) => {
  const [state, setState] = useState<UseFileUploadState>({
    isLoading: false,
    progress: 0,
    error: null,
    file: null,
    result: null,
  });

  const { handleError } = useErrorHandler();
  const abortControllerRef = useRef<AbortController | null>(null);

  const uploadFile = useCallback(
    async (file: File, isImage: boolean = true) => {
      try {
        setState((prev) => ({
          ...prev,
          isLoading: true,
          error: null,
          file,
          progress: 0,
        }));

        // Validate file
        const validation = validateFile(file, options);
        if (!validation.valid) {
          throw new Error(validation.error);
        }

        const handler = isImage ? handleImageUpload : handleFileUpload;
        const result = await handler(file, {
          ...options,
          onProgress: (progress) => {
            setState((prev) => ({ ...prev, progress: Math.round(progress * 0.6) }));
            options.onProgress?.(progress);
          },
        });

        // POST the base64 data to the server and get back a persistent URL
        setState((prev) => ({ ...prev, progress: 65 }));
        const apiRes = await api.post<{
          url: string;
          name: string;
          type: string;
          size: number;
        }>("/api/upload", {
          base64: result.base64,
          name: file.name,
          type: file.type,
        });
        setState((prev) => ({ ...prev, progress: 95 }));

        const finalResult: UploadResult = {
          ...result,
          url: apiRes.data.url,
        };

        setState((prev) => ({
          ...prev,
          isLoading: false,
          result: finalResult,
          progress: 100,
        }));

        options.onSuccess?.(finalResult);

        if (options.showToast !== false) {
          toast.success(`File uploaded successfully: ${file.name}`);
        }

        logger.debug("File uploaded", { name: file.name, size: finalResult.size });

        return finalResult;
      } catch (error) {
        const err = error as Error;
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: err,
        }));

        options.onError?.(err);

        if (options.showToast !== false) {
          handleError(err, "file upload");
        }

        throw err;
      }
    },
    [options, handleError]
  );

  const uploadImage = useCallback(
    (file: File) => uploadFile(file, true),
    [uploadFile]
  );

  const uploadGenericFile = useCallback(
    (file: File) => uploadFile(file, false),
    [uploadFile]
  );

  const reset = useCallback(() => {
    setState({
      isLoading: false,
      progress: 0,
      error: null,
      file: null,
      result: null,
    });
  }, []);

  const cancel = useCallback(() => {
    abortControllerRef.current?.abort();
    reset();
  }, [reset]);

  return {
    ...state,
    uploadFile,
    uploadImage,
    uploadGenericFile,
    reset,
    cancel,
  };
};

/**
 * Hook for multiple file uploads
 */
export const useMultipleFileUpload = (options: UseFileUploadOptions = {}) => {
  const [state, setState] = useState<{
    isLoading: boolean;
    progress: number;
    error: Error | null;
    files: File[];
    results: UploadResult[];
  }>({
    isLoading: false,
    progress: 0,
    error: null,
    files: [],
    results: [],
  });

  const { handleError } = useErrorHandler();

  const uploadFiles = useCallback(
    async (files: File[]) => {
      try {
        setState((prev) => ({
          ...prev,
          isLoading: true,
          error: null,
          files,
          progress: 0,
        }));

        // Validate all files
        for (const file of files) {
          const validation = validateFile(file, options);
          if (!validation.valid) {
            throw new Error(`${file.name}: ${validation.error}`);
          }
        }

        const results = await handleMultipleUploads(files, {
          ...options,
          onProgress: (progress) => {
            setState((prev) => ({ ...prev, progress }));
            options.onProgress?.(progress);
          },
        });

        setState((prev) => ({
          ...prev,
          isLoading: false,
          results,
          progress: 100,
        }));

        options.onSuccess?.(results);

        if (options.showToast !== false) {
          toast.success(
            `${results.length} file(s) uploaded successfully`,
            {
              description: `Total size: ${(results.reduce((sum, r) => sum + r.size, 0) / 1024 / 1024).toFixed(2)}MB`,
            }
          );
        }

        logger.debug("Multiple files uploaded", {
          count: results.length,
          totalSize: results.reduce((sum, r) => sum + r.size, 0),
        });

        return results;
      } catch (error) {
        const err = error as Error;
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: err,
        }));

        options.onError?.(err);

        if (options.showToast !== false) {
          handleError(err, "file upload");
        }

        throw err;
      }
    },
    [options, handleError]
  );

  const reset = useCallback(() => {
    setState({
      isLoading: false,
      progress: 0,
      error: null,
      files: [],
      results: [],
    });
  }, []);

  return {
    ...state,
    uploadFiles,
    reset,
  };
};

/**
 * Hook for drag-and-drop file upload
 */
export const useDragDropUpload = (options: UseFileUploadOptions = {}) => {
  const [isDragging, setIsDragging] = useState(false);
  const upload = useFileUpload(options);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        try {
          await upload.uploadFile(files[0]);
        } catch (error) {
          logger.error("Drag-drop upload error", error as Error);
        }
      }
    },
    [upload]
  );

  return {
    ...upload,
    isDragging,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
};
