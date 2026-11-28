import { statusCodes } from "@/constants/error";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { ResponseBody } from "@/utils/apiResponse";
import { extractUserInfoFromToken } from "@/utils/auth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  await connectToDatabase();

  const body = await req.json();
  const { phoneNumber } = body;

  // Get caller's ID so we can exclude themselves from results
  const currentUser = await extractUserInfoFromToken(req);
  const excludeIds = (currentUser as any)?.id ? [(currentUser as any).id] : [];

  try {
    // The old query used status:"active" which is not a real user status.
    // Real users have status: online | away | offline. Only filter isDeleted.
    const response = await User.find({
      phoneNumber,
      isDeleted: false,
      ...(excludeIds.length ? { _id: { $nin: excludeIds } } : {}),
    }).select("-password -__v -isDeleted");

    return NextResponse.json(ResponseBody(statusCodes.OK, response));
  } catch {
    return NextResponse.json(ResponseBody(statusCodes.INTERNAL_SERVER_ERROR));
  }
}
