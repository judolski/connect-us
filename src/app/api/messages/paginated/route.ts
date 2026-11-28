/**
 * GET /api/messages/paginated?receiverId=X&limit=50&skip=0
 * Get messages with pagination
 */

import { NextRequest, NextResponse } from "next/server";
import { Message } from "@/models/message";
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
    const searchParams = request.nextUrl.searchParams;
    const receiverId = searchParams.get("receiverId");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100); // Max 100
    const skip = Math.max(parseInt(searchParams.get("skip") || "0"), 0);

    if (!receiverId) {
      return NextResponse.json(
        { success: false, error: "receiverId is required" },
        { status: 400 }
      );
    }

    // Build query for messages between two users
    const query = {
      $or: [
        { senderId: userId, receiverId },
        { senderId: receiverId, receiverId: userId },
      ],
    };

    // Get total count
    const total = await Message.countDocuments(query);

    // Get paginated messages
    const messages = await Message.find(query)
      .populate("senderId", "firstName lastName phoneNumber")
      .populate("receiverId", "firstName lastName phoneNumber")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Reverse to get chronological order for display
    const reversedMessages = messages.reverse();

    logger.debug("Messages fetched with pagination", {
      userId,
      receiverId,
      count: messages.length,
      total,
    });

    return NextResponse.json(
      {
        success: true,
        data: reversedMessages,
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
    logger.error("Fetch paginated messages error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch messages" },
      { status: 500 }
    );
  }
}
