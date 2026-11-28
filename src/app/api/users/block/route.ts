/**
 * POST /api/users/block
 * Block a user
 */

import { NextRequest, NextResponse } from "next/server";
import { UserBlocking } from "@/models/userBlocking";
import { User } from "@/models/user";
import { connectToDatabase } from "@/lib/db";
import { logger } from "@/lib/logger";
import { extractUserInfoFromToken } from "@/utils/auth";
import mongoose from "mongoose";

export async function POST(request: NextRequest) {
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

    const { blockedUserId, reason = "other" } = await request.json();

    if (!blockedUserId) {
      return NextResponse.json(
        { success: false, error: "blockedUserId is required" },
        { status: 400 }
      );
    }

    if (String(userId) === String(blockedUserId)) {
      return NextResponse.json(
        { success: false, error: "Cannot block yourself" },
        { status: 400 }
      );
    }

    // Check if user exists
    const blockedUser = await User.findById(blockedUserId);
    if (!blockedUser) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    const userObjectId = new mongoose.Types.ObjectId(userId.toString());
    const blockedUserObjectId = new mongoose.Types.ObjectId(blockedUserId.toString());

    // Check if already blocked
    const existing = await UserBlocking.findOne({
      userId: userObjectId,
      blockedUserId: blockedUserObjectId,
    });

    if (existing) {
      return NextResponse.json(
        { success: true, message: "User already blocked", data: existing },
        { status: 200 }
      );
    }

    // Create block entry
    const blocking = await UserBlocking.create({
      userId: userObjectId,
      blockedUserId: blockedUserObjectId,
      reason,
    });

    logger.info("User blocked", { userId, blockedUserId });

    return NextResponse.json(
      {
        success: true,
        message: "User blocked successfully",
        data: blocking,
      },
      { status: 201 }
    );
  } catch (error) {
    logger.error("Block user error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to block user" },
      { status: 500 }
    );
  }
}
