import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { ResponseBody } from "@/utils/apiResponse";
import { statusCodes } from "@/constants/error";
import { NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: Request) {
  await connectToDatabase();

  try {
    const { identifier } = await req.json();

    if (!identifier || typeof identifier !== "string" || !identifier.trim()) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Phone number or email is required"),
        { status: 400 }
      );
    }

    const clean = identifier.trim();
    const user = await User.findOne({
      $or: [{ phoneNumber: clean }, { email: clean }],
      isDeleted: false,
    });

    if (!user) {
      // Don't reveal user enumeration, respond successfully
      return NextResponse.json(
        ResponseBody(
          statusCodes.OK,
          { submitted: true },
          "If an account exists, a reset code has been generated"
        )
      );
    }

    // Generate 6-digit verification code or secure token
    const token = crypto.randomBytes(20).toString("hex");
    const expires = new Date(Date.now() + 3600000); // 1 hour

    user.resetPasswordToken = token;
    user.resetPasswordExpires = expires;
    await user.save();

    return NextResponse.json(
      ResponseBody(
        statusCodes.OK,
        {
          submitted: true,
          token, // Returned for testing / direct reset flow
          phoneNumber: user.phoneNumber,
        },
        "Reset token generated successfully"
      )
    );
  } catch (error: any) {
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR, null, error?.message || error),
      { status: 500 }
    );
  }
}
