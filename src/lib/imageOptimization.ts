/**
 * Image optimization utilities for handling and compressing images
 */

export interface ImageDimensions {
  width: number;
  height: number;
}

/**
 * Generate initials avatar as SVG with consistent colors based on hash
 */
export const generateInitialsAvatar = (
  firstName: string,
  lastName: string,
  size: number = 48
): string => {
  const initials = `${firstName[0]}${lastName[0]}`.toUpperCase();

  // Generate color based on name hash
  const hash = (firstName + lastName).split("").reduce((acc, char) => {
    return acc + char.charCodeAt(0);
  }, 0);

  const colors = [
    "#6366f1", // indigo
    "#3b82f6", // blue
    "#ec4899", // pink
    "#f59e0b", // amber
    "#10b981", // emerald
    "#06b6d4", // cyan
    "#8b5cf6", // violet
    "#ef4444", // red
  ];

  const color = colors[hash % colors.length];

  const svg = `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" fill="${color}" rx="8"/>
      <text 
        x="50%" 
        y="50%" 
        font-size="${size * 0.4}" 
        font-weight="600" 
        fill="white" 
        text-anchor="middle" 
        dy=".3em"
        font-family="system-ui, -apple-system, sans-serif"
      >
        ${initials}
      </text>
    </svg>
  `;

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
};

/**
 * Resize image to fit within max dimensions while maintaining aspect ratio
 */
export const getImageDimensions = (
  originalWidth: number,
  originalHeight: number,
  maxWidth: number,
  maxHeight: number
): ImageDimensions => {
  let width = originalWidth;
  let height = originalHeight;

  if (width > maxWidth) {
    height = (height * maxWidth) / width;
    width = maxWidth;
  }

  if (height > maxHeight) {
    width = (width * maxHeight) / height;
    height = maxHeight;
  }

  return { width, height };
};

/**
 * Compress image file before upload
 * Returns base64 string and file size
 */
export const compressImage = async (
  file: File,
  maxWidth: number = 1024,
  maxHeight: number = 1024,
  quality: number = 0.8
): Promise<{ base64: string; size: number; type: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement("canvas");
        const { width, height } = getImageDimensions(
          img.width,
          img.height,
          maxWidth,
          maxHeight
        );

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Failed to get canvas context"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Failed to compress image"));
              return;
            }

            const reader = new FileReader();
            reader.onload = (e) => {
              resolve({
                base64: e.target?.result as string,
                size: blob.size,
                type: blob.type,
              });
            };
            reader.readAsDataURL(blob);
          },
          "image/webp",
          quality
        );
      };

      img.onerror = () => {
        reject(new Error("Failed to load image"));
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = () => {
      reject(new Error("Failed to read file"));
    };

    reader.readAsDataURL(file);
  });
};

/**
 * Check if file is a valid image
 */
export const isValidImage = (file: File): boolean => {
  const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const maxSize = 5 * 1024 * 1024; // 5MB

  return validTypes.includes(file.type) && file.size <= maxSize;
};

/**
 * Get image URL with optimization parameters
 */
export const getOptimizedImageUrl = (
  url: string,
  width?: number,
  height?: number,
  quality: number = 80
): string => {
  // If using Next.js Image Optimization
  const params = new URLSearchParams();

  if (width) params.append("w", width.toString());
  if (height) params.append("h", height.toString());
  params.append("q", quality.toString());

  // This assumes the image is served through Next.js Image Optimization
  // In production, replace with your CDN URL pattern
  if (params.toString()) {
    return `${url}?${params.toString()}`;
  }

  return url;
};

/**
 * Generate multiple image sizes for responsive images
 */
export const generateResponsiveImageSizes = (
  url: string
): {
  thumbnail: string;
  small: string;
  medium: string;
  large: string;
} => {
  return {
    thumbnail: getOptimizedImageUrl(url, 64, 64, 60),
    small: getOptimizedImageUrl(url, 128, 128, 70),
    medium: getOptimizedImageUrl(url, 256, 256, 80),
    large: getOptimizedImageUrl(url, 1024, 1024, 90),
  };
};
