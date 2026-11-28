/**
 * GET /api/users/blocked
 * Get list of blocked users
 */

import { NextRequest, NextResponse } from "next/server";
import { UserBlocking } from "@/models/userBlocking";
import { connectToDatabase } from "@/lib/db";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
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
    const limit = Math.min(parseInt(request.nextUrl.searchParams.get("limit") || "50"), 100);
    const skip = Math.max(parseInt(request.nextUrl.searchParams.get("skip") || "0"), 0);

    // Get blocked users with pagination
    const blockedUsers = await UserBlocking.find({ userId })
      .populate("blockedUserId", "firstName lastName phoneNumber email status")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Get total count
    const total = await UserBlocking.countDocuments({ userId });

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
