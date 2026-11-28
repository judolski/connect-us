/**
 * POST /api/presence
 * Update user online status and last seen timestamp
 */

import { NextRequest, NextResponse } from "next/server";
import { User } from "@/models/user";
import { connectToDatabase } from "@/lib/db";
import Pusher from "pusher";
import { logger } from "@/lib/logger";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
});

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();
    const { userId, status = "online" } = await request.json();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "User ID is required" },
        { status: 400 }
      );
    }

    // Validate status
    if (!["online", "away", "offline"].includes(status)) {
      return NextResponse.json(
        { success: false, error: "Invalid status" },
        { status: 400 }
      );
    }

    // Update user status and last seen
    const user = await User.findByIdAndUpdate(
      userId,
      {
        status,
        lastSeen: new Date(),
      },
      { new: true }
    ).select("-password");

    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    // Broadcast status change via Pusher
    await pusher.trigger("presence-channel", "user-status-changed", {
      userId: user._id,
      status,
      lastSeen: user.lastSeen,
      firstName: user.firstName,
      lastName: user.lastName,
    });

    logger.debug("User presence updated", { userId, status });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: user._id,
          status,
          lastSeen: user.lastSeen,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Presence update error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to update presence" },
      { status: 500 }
    );
  }
}
