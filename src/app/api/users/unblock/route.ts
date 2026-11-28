/**
 * DELETE /api/users/unblock?blockedUserId=X
 * Unblock a user
 */

import { NextRequest, NextResponse } from "next/server";
import { UserBlocking } from "@/models/userBlocking";
import { connectToDatabase } from "@/lib/db";
import { logger } from "@/lib/logger";
import { extractUserInfoFromToken } from "@/utils/auth";
import mongoose from "mongoose";

export async function DELETE(request: NextRequest) {
  try {
    await connectToDatabase();

    const userInfo = await extractUserInfoFromToken(request);
    const userId = userInfo?.id;
    if (!userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const blockedUserId = request.nextUrl.searchParams.get("blockedUserId");

    if (!blockedUserId) {
      return NextResponse.json(
        { success: false, error: "blockedUserId is required" },
        { status: 400 }
      );
    }

    const userObjectId = new mongoose.Types.ObjectId(userId.toString());
    const blockedUserObjectId = new mongoose.Types.ObjectId(blockedUserId.toString());

    // Find and delete block entry
    const result = await UserBlocking.findOneAndDelete({
      userId: userObjectId,
      blockedUserId: blockedUserObjectId,
    });

    if (!result) {
      // Also check with string match in case legacy records exist
      await UserBlocking.findOneAndDelete({
        userId,
        blockedUserId,
      });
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
