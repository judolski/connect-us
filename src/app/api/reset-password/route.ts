import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { ResponseBody } from "@/utils/apiResponse";
import { statusCodes } from "@/constants/error";
import { encryptPassword } from "@/utils/auth";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  await connectToDatabase();

  try {
    const { token, code, newPassword } = await req.json();
    const verificationCode = (code || token || "").toString().trim();

    if (!verificationCode) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "Reset code is required"
        ),
        { status: 400 }
      );
    }

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "New password must be at least 6 characters"
        ),
        { status: 400 }
      );
    }

    const user = await User.findOne({
      resetPasswordToken: verificationCode,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "Reset code is invalid or has expired (codes expire after 20 minutes)"
        ),
        { status: 400 }
      );
    }

    const hashed = await encryptPassword(newPassword);
    user.password = hashed;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    return NextResponse.json(
      ResponseBody(statusCodes.OK, null, "Password reset successfully")
    );
  } catch (error: any) {
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR, null, error?.message || error),
      { status: 500 }
    );
  }
}
