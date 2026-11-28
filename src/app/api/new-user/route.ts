import { connectToDatabase } from "@/lib/db";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { User } from "@/models/user";
import { statusCodes } from "@/constants/error";
import { Role } from "@/models/role";
import { ResponseBody } from "@/utils/apiResponse";
import { encryptPassword } from "@/utils/auth";

let emailIndexFixed = false;

async function ensurePartialEmailIndex() {
  if (emailIndexFixed) return;
  try {
    const indexes = await User.collection.indexes();
    const oldEmailIdx = indexes.find(
      (idx: any) =>
        idx.name === "email_1" && !idx.partialFilterExpression
    );
    if (oldEmailIdx) {
      await User.collection.dropIndex("email_1");
    }
    await User.collection.createIndex(
      { email: 1 },
      {
        unique: true,
        partialFilterExpression: { email: { $type: "string" } },
      }
    );
    emailIndexFixed = true;
  } catch {
    // Non-fatal if index already matches
  }
}

export async function POST(req: Request) {
  await connectToDatabase();
  await ensurePartialEmailIndex();

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const body = await req.json();
    Object.entries(body).forEach(([key, value]) => {
      if (typeof value === "string") {
        body[key] = value.trim();
      }
    });

    const { phoneNumber, email, password } = body;

    if (!phoneNumber || !password) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "Phone number and password are required"
        )
      );
    }

    const checkConditions: any[] = [{ phoneNumber: phoneNumber }];
    if (email && email.trim()) {
      checkConditions.push({ email: email.trim() });
    }

    const emailOrPhoneExist = await User.findOne({
      $or: checkConditions,
    });

    if (emailOrPhoneExist) {
      const existingValue =
        email && emailOrPhoneExist.email === email
          ? emailOrPhoneExist.email
          : emailOrPhoneExist.phoneNumber;

      return NextResponse.json(
        ResponseBody(
          statusCodes.CONFLICT,
          null,
          `${existingValue} already exists in the system`
        )
      );
    }

    const passwordHarsh = await encryptPassword(password);
    if (!passwordHarsh) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.INTERNAL_SERVER_ERROR,
          null,
          `Unable to complete your request`
        )
      );
    }

    let role = await Role.findOne({ name: "User" });
    if (!role) {
      role = await Role.create({ name: "User" });
    }

    const trimmedEmail = email?.trim();
    const response = new User({
      phoneNumber,
      ...(trimmedEmail ? { email: trimmedEmail } : {}),
      firstName: body.firstName?.trim() || "",
      lastName: body.lastName?.trim() || "",
      password: passwordHarsh,
      roleId: role._id,
    });

    await response.save({ session });

    if (!response) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.INTERNAL_SERVER_ERROR,
          null,
          `Unable to complete your request`
        )
      );
    }

    await session.commitTransaction();
    return NextResponse.json(ResponseBody(statusCodes.OK, response));
  } catch (err) {
    await session.abortTransaction().catch(() => {});
    return NextResponse.json(
      ResponseBody(
        statusCodes.INTERNAL_SERVER_ERROR,
        null,
        `Unable to complete your request.\n ${err}`
      )
    );
  } finally {
    session.endSession();
  }
}
