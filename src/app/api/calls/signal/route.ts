import { NextRequest, NextResponse } from "next/server";
import Pusher from "pusher";
import { connectToDatabase } from "@/lib/db";
import { UserBlocking } from "@/models/userBlocking";
import { extractUserInfoFromToken } from "@/utils/auth";
import { ResponseBody } from "@/utils/apiResponse";
import { statusCodes } from "@/constants/error";
import { sendPushToUser } from "@/lib/webPush";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
  useTLS: true,
});

const ALLOWED_SIGNALS = new Set([
  "call-offer",
  "call-answer",
  "ice-candidate",
  "call-reject",
  "call-end",
]);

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

    const senderId = String((currentUser as any).id);
    const body = await req.json();
    const { targetUserId, type, callType, payload, callerInfo, callId } = body;

    if (!targetUserId || !type || !ALLOWED_SIGNALS.has(type)) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Invalid call signal payload"),
        { status: 400 }
      );
    }

    // Prevent calling if either user has blocked the other
    if (type === "call-offer") {
      const blockExists = await UserBlocking.findOne({
        $or: [
          { userId: targetUserId, blockedUserId: senderId },
          { userId: senderId, blockedUserId: targetUserId },
        ],
      }).lean();

      if (blockExists) {
        return NextResponse.json(
          ResponseBody(statusCodes.FORBIDDEN, null, "Cannot call this user"),
          { status: 403 }
        );
      }
    }

    await pusher.trigger(`private-chat-${targetUserId}`, "call-signal", {
      senderId,
      type,
      callType: callType || "audio",
      callId: callId ?? null,
      payload: payload ?? null,
      callerInfo: callerInfo ?? null,
    });

    if (type === "call-offer") {
      const callerName =
        [callerInfo?.firstName, callerInfo?.lastName]
          .filter(Boolean)
          .join(" ") || "Someone";
      await sendPushToUser(String(targetUserId), {
        title: callerName,
        body:
          callType === "video"
            ? "Incoming video call..."
            : "Incoming voice call...",
        url: "/chat-list",
        tag: "connectus-incoming-call",
      });
    }

    return NextResponse.json(ResponseBody(statusCodes.OK, { sent: true }));
  } catch (error) {
    return NextResponse.json(
      ResponseBody(
        statusCodes.INTERNAL_SERVER_ERROR,
        null,
        `Call signal failed: ${error}`
      ),
      { status: 500 }
    );
  }
}
