/**
 * File upload handler utility
 * Manages file uploads with validation, compression, and progress tracking
 */

import { compressImage, isValidImage } from "./imageOptimization";
import { logger } from "./logger";

export interface UploadOptions {
  maxSize?: number; // bytes
  allowedTypes?: string[];
  compress?: boolean;
  onProgress?: (progress: number) => void;
}

export interface UploadResult {
  base64?: string;
  url?: string;
  size: number;
  type: string;
  name: string;
}

/**
 * Validate file before upload
 */
export const validateFile = (
  file: File,
  options: UploadOptions = {}
): { valid: boolean; error?: string } => {
  const {
    maxSize = 5 * 1024 * 1024, // 5MB default
    allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"],
  } = options;

  // Check file type
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `File type not allowed. Allowed types: ${allowedTypes.join(", ")}`,
    };
  }

  // Check file size
  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File too large. Maximum size: ${(maxSize / 1024 / 1024).toFixed(2)}MB`,
    };
  }

  return { valid: true };
};

/**
 * Handle image upload with validation and optional compression
 */
export const handleImageUpload = async (
  file: File,
  options: UploadOptions = {}
): Promise<UploadResult> => {
  const { compress = true, onProgress } = options;

  // Validate file
  const validation = validateFile(file, options);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  try {
    onProgress?.(10);

    // Check if image format is valid
    if (!isValidImage(file)) {
      throw new Error("Invalid image format");
    }

    onProgress?.(30);

    // Compress if enabled
    let uploadData: { base64: string; size: number; type: string };

    if (compress) {
      logger.debug("Compressing image", { size: file.size });
      uploadData = await compressImage(file, 1024, 1024, 0.8);
    } else {
      const reader = new FileReader();
      uploadData = await new Promise((resolve, reject) => {
        reader.onload = (e) => {
          resolve({
            base64: e.target?.result as string,
            size: file.size,
            type: file.type,
          });
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
    }

    onProgress?.(70);

    logger.debug("Image prepared for upload", {
      originalSize: file.size,
      compressedSize: uploadData.size,
      compression: `${((1 - uploadData.size / file.size) * 100).toFixed(1)}%`,
    });

    onProgress?.(100);

    return {
      base64: uploadData.base64,
      size: uploadData.size,
      type: uploadData.type,
      name: file.name,
    };
  } catch (error) {
    logger.error("Image upload error", error as Error);
    throw error;
  }
};

/**
 * Handle file upload (generic)
 */
export const handleFileUpload = async (
  file: File,
  options: UploadOptions = {}
): Promise<UploadResult> => {
  const { maxSize = 10 * 1024 * 1024, onProgress } = options; // 10MB default

  // Validate size only (allow any file type for generic uploads)
  if (file.size > maxSize) {
    throw new Error(
      `File too large. Maximum: ${(maxSize / 1024 / 1024).toFixed(2)}MB`
    );
  }

  try {
    onProgress?.(20);

    const reader = new FileReader();
    const result: UploadResult = await new Promise((resolve, reject) => {
      reader.onload = (e) => {
        resolve({
          base64: e.target?.result as string,
          size: file.size,
          type: file.type,
          name: file.name,
        });
      };
      reader.onprogress = (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 80 + 20;
          onProgress?.(percentComplete);
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    onProgress?.(100);
    return result;
  } catch (error) {
    logger.error("File upload error", error as Error);
    throw error;
  }
};

/**
 * Handle multiple file uploads
 */
export const handleMultipleUploads = async (
  files: File[],
  options: UploadOptions = {}
): Promise<UploadResult[]> => {
  const results: UploadResult[] = [];
  const totalFiles = files.length;

  for (let i = 0; i < files.length; i++) {
    try {
      const file = files[i];
      const isImage = file.type.startsWith("image/");

      const handler = isImage ? handleImageUpload : handleFileUpload;
      const result = await handler(file, {
        ...options,
        onProgress: (progress) => {
          const fileProgress = (i * 100 + progress) / totalFiles;
          options.onProgress?.(fileProgress);
        },
      });

      results.push(result);
    } catch (error) {
      logger.error(`Error uploading file ${i}`, error as Error);
      // Continue with next file instead of failing completely
    }
  }

  return results;
};

/**
 * Generate file input element programmatically
 */
export const createFileInput = (options?: {
  accept?: string;
  multiple?: boolean;
  onChange: (files: FileList | null) => void;
}): HTMLInputElement => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = options?.accept || "image/*";
  input.multiple = options?.multiple ?? false;

  input.addEventListener("change", (e) => {
    const target = e.target as HTMLInputElement;
    options?.onChange(target.files);
  });

  return input;
};

/**
 * Trigger file picker dialog
 */
export const selectFiles = (options?: {
  accept?: string;
  multiple?: boolean;
}): Promise<File[]> => {
  return new Promise((resolve) => {
    const input = createFileInput({
      accept: options?.accept || "image/*",
      multiple: options?.multiple ?? false,
      onChange: (files) => {
        resolve(files ? Array.from(files) : []);
      },
    });

    input.click();
  });
};

/**
 * Get file extension from file type
 */
export const getFileExtension = (mimeType: string): string => {
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      "docx",
  };

  return extensions[mimeType] || "unknown";
};

/**
 * Format file size for display
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
};
