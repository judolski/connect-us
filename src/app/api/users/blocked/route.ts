/**
 * GET /api/users/blocked
 * Get list of blocked users
 */

import { NextRequest, NextResponse } from "next/server";
import { UserBlocking } from "@/models/userBlocking";
import { connectToDatabase } from "@/lib/db";
import { logger } from "@/lib/logger";
import { extractUserInfoFromToken } from "@/utils/auth";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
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

    const userObjectId = new mongoose.Types.ObjectId(userId.toString());
    const limit = Math.min(parseInt(request.nextUrl.searchParams.get("limit") || "50"), 100);
    const skip = Math.max(parseInt(request.nextUrl.searchParams.get("skip") || "0"), 0);

    // Get blocked users with pagination
    const blockedUsers = await UserBlocking.find({
      $or: [{ userId: userObjectId }, { userId }],
    })
      .populate("blockedUserId", "firstName lastName phoneNumber email status profileImage")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Get total count
    const total = await UserBlocking.countDocuments({
      $or: [{ userId: userObjectId }, { userId }],
    });

    logger.debug("Blocked users fetched", { userId, count: blockedUsers.length });

    return NextResponse.json(
      {
        success: true,
        data: blockedUsers,
        pagination: {
          total,
          limit,
          skip,
          hasMore: skip + limit < total,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Fetch blocked users error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch blocked users" },
      { status: 500 }
    );
  }
}
