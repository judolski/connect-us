import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile, unlink } from "fs/promises";
import path from "path";
import { logger } from "@/lib/logger";
import { ErrorCodes } from "@/lib/errorHandler";

/**
 * POST /api/upload
 * Handle file uploads
 * Body: { base64: string, name: string, type: string }
 * Returns: { url: string, name: string, type: string, size: number }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { base64, name, type } = body;

    // Validate input
    if (!base64 || !name || !type) {
      logger.warn("Upload validation failed", { missing: { base64, name, type } });
      return NextResponse.json(
        {
          error: "File validation failed",
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    // Parse base64
    const buffer = Buffer.from(base64.split(",")[1] || base64, "base64");

    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024;
    if (buffer.length > maxSize) {
      logger.warn("Upload file too large", {
        size: buffer.length,
        maxSize,
      });
      return NextResponse.json(
        {
          error: `File too large. Maximum: ${(maxSize / 1024 / 1024).toFixed(2)}MB`,
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    // Generate unique filename
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const rawExt = (name.split(".").pop() || "bin").replace(/[^a-zA-Z0-9]/g, "");
    const extension = rawExt || "bin";
    const filename = `upload_${timestamp}_${random}.${extension}`;

    // Persist file in public/uploads
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });
    await writeFile(path.join(uploadsDir, filename), buffer);

    const uploadedUrl = `/uploads/${filename}`;

    logger.debug("File upload successful", {
      filename,
      size: buffer.length,
      type,
      url: uploadedUrl,
    });

    // Return success response
    return NextResponse.json(
      {
        url: uploadedUrl,
        name,
        type,
        size: buffer.length,
        filename,
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Upload endpoint error", error as Error);

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        {
          error: "Invalid request format",
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: "Server error. Please try again later.",
        code: ErrorCodes.INTERNAL_SERVER_ERROR,
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/upload
 * Delete uploaded file
 * Query: ?filename=...
 */
export async function DELETE(request: NextRequest) {
  try {
    const filename = request.nextUrl.searchParams.get("filename");

    if (!filename) {
      return NextResponse.json(
        {
          error: "Filename required",
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    // Validate filename format (prevent directory traversal)
    if (
      filename.includes("..") ||
      filename.includes("/") ||
      filename.includes("\\")
    ) {
      return NextResponse.json(
        {
          error: "Invalid filename",
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    const filePath = path.join(process.cwd(), "public", "uploads", filename);
    try {
      await unlink(filePath);
    } catch (unlinkErr: unknown) {
      if ((unlinkErr as NodeJS.ErrnoException)?.code !== "ENOENT") {
        throw unlinkErr;
      }
    }

    logger.debug("File deleted", { filename });

    return NextResponse.json(
      { success: true, filename },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Delete upload error", error as Error);

    return NextResponse.json(
      {
        error: "Server error. Please try again later.",
        code: ErrorCodes.INTERNAL_SERVER_ERROR,
      },
      { status: 500 }
    );
  }
}
