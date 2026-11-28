/**
 * DELETE /api/users/unblock?blockedUserId=X
 * Unblock a user
 */

import { NextRequest, NextResponse } from "next/server";
import { UserBlocking } from "@/models/userBlocking";
import { connectToDatabase } from "@/lib/db";
import { logger } from "@/lib/logger";

export async function DELETE(request: NextRequest) {
  try {
    await connectToDatabase();

    const userInfo = request.cookies.get("user-info")?.value;
    if (!userInfo) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id: userId } = JSON.parse(userInfo);
    const blockedUserId = request.nextUrl.searchParams.get("blockedUserId");

    if (!blockedUserId) {
      return NextResponse.json(
        { success: false, error: "blockedUserId is required" },
        { status: 400 }
      );
    }

    // Find and delete block entry
    const result = await UserBlocking.findOneAndDelete({
      userId,
      blockedUserId,
    });

    if (!result) {
      return NextResponse.json(
        { success: false, error: "Block entry not found" },
        { status: 404 }
      );
    }

    logger.info("User unblocked", { userId, blockedUserId });

    return NextResponse.json(
      { success: true, message: "User unblocked successfully" },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Unblock user error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to unblock user" },
      { status: 500 }
    );
  }
}
