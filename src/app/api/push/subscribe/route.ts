import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { PushSubscription } from "@/models/pushSubscription";
import { extractUserInfoFromToken } from "@/utils/auth";
import { ResponseBody } from "@/utils/apiResponse";
import { statusCodes } from "@/constants/error";

export async function POST(req: NextRequest) {
  try {
    await connectToDatabase();
    const currentUser = await extractUserInfoFromToken(req);
    if (!currentUser || !(currentUser as any).id) {
      return currentUser instanceof NextResponse
        ? currentUser
        : NextResponse.json(ResponseBody(statusCodes.UNAUTHORIZED, null), {
            status: 401,
          });
    }

    const userId = String((currentUser as any).id);
    const body = await req.json();
    const { subscription } = body;

    if (
      !subscription?.endpoint ||
      !subscription?.keys?.p256dh ||
      !subscription?.keys?.auth
    ) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Invalid push subscription"),
        { status: 400 }
      );
    }

    await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        $set: {
          userId,
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
          },
          userAgent: req.headers.get("user-agent") || "",
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json(ResponseBody(statusCodes.OK, { subscribed: true }));
  } catch (error) {
    return NextResponse.json(
      ResponseBody(
        statusCodes.INTERNAL_SERVER_ERROR,
        null,
        `Failed to save push subscription: ${error}`
      ),
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await connectToDatabase();
    const currentUser = await extractUserInfoFromToken(req);
    if (!currentUser || !(currentUser as any).id) {
      return currentUser instanceof NextResponse
        ? currentUser
        : NextResponse.json(ResponseBody(statusCodes.UNAUTHORIZED, null), {
            status: 401,
          });
    }

    const body = await req.json().catch(() => ({}));
    if (body?.endpoint) {
      await PushSubscription.deleteOne({
        endpoint: body.endpoint,
        userId: String((currentUser as any).id),
      });
    }

    return NextResponse.json(ResponseBody(statusCodes.OK, { unsubscribed: true }));
  } catch {
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR, null),
      { status: 500 }
    );
  }
}
