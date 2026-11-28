/**
 * GET /api/users/paginated?limit=20&skip=0&search=query
 * Get users list with pagination and search
 */

import { NextRequest, NextResponse } from "next/server";
import { User } from "@/models/user";
import { UserBlocking } from "@/models/userBlocking";
import { connectToDatabase } from "@/lib/db";
import { logger } from "@/lib/logger";
import { extractUserInfoFromToken } from "@/utils/auth";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const currentUser = await extractUserInfoFromToken(request);
    const currentUserId = (currentUser as any)?.id;
    if (!currentUserId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const skip = Math.max(parseInt(searchParams.get("skip") || "0"), 0);
    const search = searchParams.get("search") || "";
    const sortBy = searchParams.get("sortBy") || "createdAt";

    // status: "active" was a legacy value; real users are online/away/offline.
    // Only filter out deleted accounts.
    let query: any = { isDeleted: false };

    if (search.trim()) {
      const trimmed = search.trim();
      const digitsOnly = trimmed.replace(/\D/g, "");
      const orConditions: any[] = [
        { firstName: { $regex: trimmed, $options: "i" } },
        { lastName: { $regex: trimmed, $options: "i" } },
        { phoneNumber: { $regex: trimmed, $options: "i" } },
        { email: { $regex: trimmed, $options: "i" } },
      ];
      if (digitsOnly.length >= 6) {
        orConditions.push({
          phoneNumber: { $regex: digitsOnly.slice(-10), $options: "i" },
        });
      }
      query.$or = orConditions;
    }

    // Get blocked users
    const blockedUsers = await UserBlocking.find({ userId: currentUserId }).select(
      "blockedUserId"
    );
    const blockedUserIds = blockedUsers.map((b) => b.blockedUserId);

    // Exclude current user and blocked users
    query._id = {
      $nin: [currentUserId, ...blockedUserIds],
    };

    // Get total count
    const total = await User.countDocuments(query);

    // Build sort object
    const sortObj: any = {};
    if (sortBy === "name") {
      sortObj.firstName = 1;
      sortObj.lastName = 1;
    } else if (sortBy === "recent") {
      sortObj.createdAt = -1;
    } else {
      sortObj.createdAt = -1;
    }

    // Get paginated users
    const users = await User.find(query)
      .select("firstName lastName phoneNumber email profileImage status lastSeen")
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean();

    logger.debug("Users fetched with pagination", {
      currentUserId,
      search,
      count: users.length,
      total,
    });

    return NextResponse.json(
      {
        success: true,
        data: users,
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
    logger.error("Fetch paginated users error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch users" },
      { status: 500 }
    );
  }
}
