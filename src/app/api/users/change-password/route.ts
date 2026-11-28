import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { ResponseBody } from "@/utils/apiResponse";
import { statusCodes } from "@/constants/error";
import { extractUserInfoFromToken, encryptPassword } from "@/utils/auth";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  await connectToDatabase();

  try {
    const userInfo = await extractUserInfoFromToken(req);
    const userId = (userInfo as any)?.id;

    if (!userId) {
      return NextResponse.json(
        ResponseBody(statusCodes.UNAUTHORIZED, null, "Authentication required"),
        { status: 401 }
      );
    }

    const body = await req.json();
    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "Current and new password are required"
        ),
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "New password must be at least 6 characters long"
        ),
        { status: 400 }
      );
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json(
        ResponseBody(statusCodes.NOT_FOUND, null, "User not found"),
        { status: 404 }
      );
    }

    if (user.password) {
      const match = await bcrypt.compare(currentPassword, user.password);
      if (!match) {
        return NextResponse.json(
          ResponseBody(
            statusCodes.BAD_REQUEST,
            null,
            "Current password is incorrect"
          ),
          { status: 400 }
        );
      }
    }

    const hashed = await encryptPassword(newPassword);
    user.password = hashed;
    await user.save();

    return NextResponse.json(
      ResponseBody(statusCodes.OK, null, "Password changed successfully")
    );
  } catch (error: any) {
    return NextResponse.json(
      ResponseBody(
        statusCodes.INTERNAL_SERVER_ERROR,
        null,
        `Failed to change password: ${error?.message || error}`
      ),
      { status: 500 }
    );
  }
}
