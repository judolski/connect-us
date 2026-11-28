import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { UploadedFile } from "@/models/uploadedFile";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await connectToDatabase();
    const { id } = await context.params;
    const file = await UploadedFile.findById(id).lean<{
      name: string;
      type: string;
      size: number;
      data: Buffer | { buffer: Buffer };
    }>();

    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const buffer = Buffer.isBuffer(file.data)
      ? file.data
      : Buffer.from((file.data as { buffer: Buffer }).buffer);

    const safeName = file.name.replace(/[^\w.\- ]/g, "_");
    const isInline =
      file.type.startsWith("image/") || file.type === "application/pdf";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": file.type || "application/octet-stream",
        "Content-Disposition": `${isInline ? "inline" : "attachment"}; filename="${safeName}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to load file" }, { status: 500 });
  }
}
