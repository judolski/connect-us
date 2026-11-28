import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { UploadedFile } from "@/models/uploadedFile";
import { logger } from "@/lib/logger";
import { ErrorCodes } from "@/lib/errorHandler";

/**
 * POST /api/upload
 * Handle file uploads (stored in MongoDB so it works on both localhost and Vercel)
 * Body: { base64: string, name: string, type: string }
 */
export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();
    const { base64, name, type } = body;

    if (!base64 || !name || !type) {
      logger.warn("Upload validation failed", {
        missing: { base64: !base64, name: !name, type: !type },
      });
      return NextResponse.json(
        {
          error: "File validation failed",
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(base64.split(",")[1] || base64, "base64");

    // 10MB limit (MongoDB BSON doc limit is 16MB)
    const maxSize = 10 * 1024 * 1024;
    if (buffer.length > maxSize) {
      return NextResponse.json(
        {
          error: `File too large. Maximum: ${(maxSize / 1024 / 1024).toFixed(2)}MB`,
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    const savedFile = await UploadedFile.create({
      name,
      type,
      size: buffer.length,
      data: buffer,
    });

    const uploadedUrl = `/api/upload/${savedFile._id.toString()}`;

    logger.debug("File upload successful", {
      id: savedFile._id,
      size: buffer.length,
      type,
      url: uploadedUrl,
    });

    return NextResponse.json(
      {
        url: uploadedUrl,
        name,
        type,
        size: buffer.length,
        filename: savedFile._id.toString(),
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
 * DELETE /api/upload?filename=<id>
 * Delete uploaded file by ID
 */
export async function DELETE(request: NextRequest) {
  try {
    await connectToDatabase();
    const id = request.nextUrl.searchParams.get("filename");

    if (!id) {
      return NextResponse.json(
        {
          error: "Filename required",
          code: ErrorCodes.VALIDATION_FAILED,
        },
        { status: 400 }
      );
    }

    await UploadedFile.findByIdAndDelete(id);
    logger.debug("File deleted", { id });

    return NextResponse.json({ success: true, filename: id }, { status: 200 });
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
