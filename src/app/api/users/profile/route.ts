import { statusCodes } from "@/constants/error";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { ResponseBody } from "@/utils/apiResponse";
import { extractUserInfoFromToken } from "@/utils/auth";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  await connectToDatabase();

  try {
    const userInfo = await extractUserInfoFromToken(req);
    const { id } = userInfo;

    if (!id) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "User ID is required")
      );
    }

    const profile = await User.findById(id).select(
      "-password -__v -isDeleted  -updatedAt"
    );
    if (!profile) {
      return NextResponse.json(
        ResponseBody(statusCodes.NOT_FOUND, null, "User not found")
      );
    }
    return NextResponse.json(ResponseBody(statusCodes.OK, profile));
  } catch (error) {
    return NextResponse.json(ResponseBody(statusCodes.INTERNAL_SERVER_ERROR));
  }
}

export async function PUT(req: Request) {
  await connectToDatabase();

  try {
    const userInfo = await extractUserInfoFromToken(req);
    const { id } = userInfo;

    if (!id) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "User ID is required")
      );
    }

    const body = await req.json();

    // Allow updating profileImage alone, or full profile details
    const isImageOnlyUpdate =
      body.profileImage !== undefined &&
      body.firstName === undefined &&
      body.lastName === undefined &&
      body.email === undefined;

    if (!isImageOnlyUpdate) {
      const missingFields = [];
      if (!body.firstName?.trim()) missingFields.push("firstName");
      if (!body.lastName?.trim()) missingFields.push("lastName");
      // email is optional — omit from required check

      if (missingFields.length > 0) {
        return NextResponse.json(
          ResponseBody(
            statusCodes.BAD_REQUEST,
            null,
            `${missingFields.join(", ")} ${
              missingFields.length > 1 ? "are" : "is"
            } required`
          )
        );
      }
    }

    const updatePayload: Record<string, unknown> = {};
    if (body.firstName !== undefined) updatePayload.firstName = body.firstName;
    if (body.lastName !== undefined) updatePayload.lastName = body.lastName;
    // Allow clearing email (null) or setting a new one
    if ("email" in body) {
      updatePayload.email = body.email?.trim() || null;
    }
    if (body.profileImage !== undefined)
      updatePayload.profileImage = body.profileImage;

    const updatedProfile = await User.findByIdAndUpdate(id, updatePayload, {
      new: true,
    }).select("-password -__v -isDeleted -updatedAt");
    if (!updatedProfile) {
      return NextResponse.json(
        ResponseBody(statusCodes.NOT_FOUND, null, "User not found")
      );
    }

    return NextResponse.json(ResponseBody(statusCodes.OK, updatedProfile));
  } catch (error) {
    return NextResponse.json(ResponseBody(statusCodes.INTERNAL_SERVER_ERROR));
  }
}
