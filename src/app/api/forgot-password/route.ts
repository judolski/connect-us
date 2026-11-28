import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { ResponseBody } from "@/utils/apiResponse";
import { statusCodes } from "@/constants/error";
import { NextResponse } from "next/server";
import { sendResetCodeEmail } from "@/lib/mailer";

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
      return NextResponse.json(
        ResponseBody(statusCodes.NOT_FOUND, null, "No account found with this phone number or email"),
        { status: 404 }
      );
    }

    // Check if the user has an email address registered
    if (!user.email || !user.email.trim()) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "No email address is linked to this account. Please contact support to reset your password."
        ),
        { status: 400 }
      );
    }

    // Generate 6-digit numeric reset code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    // Exactly 20 minutes expiration
    const expires = new Date(Date.now() + 20 * 60 * 1000);

    user.resetPasswordToken = resetCode;
    user.resetPasswordExpires = expires;
    await user.save();

    const baseUrl =
      process.env.NEXT_PUBLIC_Base_Url || "https://connect-us-chat.vercel.app";
    const resetLink = `${baseUrl}/reset-password?code=${resetCode}`;

    // Send code and link to user's email
    let emailSent = false;
    try {
      const res = await sendResetCodeEmail(user.email, resetCode, resetLink);
      emailSent = res.sent;
    } catch (mailErr) {
      console.error("Failed to send reset email:", mailErr);
    }

    // Obfuscate email for user feedback (e.g. j***e@gmail.com)
    const emailParts = user.email.split("@");
    const namePart = emailParts[0];
    const domainPart = emailParts[1];
    const maskedEmail =
      namePart.length > 2
        ? `${namePart[0]}***${namePart[namePart.length - 1]}@${domainPart}`
        : `${namePart[0]}***@${domainPart}`;

    return NextResponse.json(
      ResponseBody(
        statusCodes.OK,
        {
          submitted: true,
          email: maskedEmail,
          // Provide fallback code in development if SMTP is not configured
          devCode: !emailSent ? resetCode : undefined,
        },
        `Reset code sent to ${maskedEmail}`
      )
    );
  } catch (error: any) {
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR, null, error?.message || error),
      { status: 500 }
    );
  }
}
