/**
 * GET /api/messages/search?q=keyword&receiverId=X&limit=50&skip=0
 * Search messages within a conversation
 */

import { NextRequest, NextResponse } from "next/server";
import { Message } from "@/models/message";
import { connectToDatabase } from "@/lib/db";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const searchParams = request.nextUrl.searchParams;
    const query = searchParams.get("q");
    const receiverId = searchParams.get("receiverId");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100); // Max 100
    const skip = Math.max(parseInt(searchParams.get("skip") || "0"), 0);

    // Get user from middleware cookie
    const userInfo = request.cookies.get("user-info")?.value;
    if (!userInfo) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id: userId } = JSON.parse(userInfo);

    if (!query || !receiverId) {
      return NextResponse.json(
        { success: false, error: "Query and receiverId are required" },
        { status: 400 }
      );
    }

    // Build search filter
    const searchFilter = {
      $or: [
        {
          senderId: userId,
          receiverId,
          message: { $regex: query, $options: "i" },
        },
        {
          senderId: receiverId,
          receiverId: userId,
          message: { $regex: query, $options: "i" },
        },
      ],
    };

    // Execute search with pagination
    const messages = await Message.find(searchFilter)
      .populate("senderId", "firstName lastName phoneNumber")
      .populate("receiverId", "firstName lastName phoneNumber")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Get total count for pagination
    const total = await Message.countDocuments(searchFilter);

    logger.debug("Message search executed", {
      query,
      receiverId,
      resultCount: messages.length,
    });

    return NextResponse.json(
      {
        success: true,
        data: messages,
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
    logger.error("Message search error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to search messages" },
      { status: 500 }
    );
  }
}
