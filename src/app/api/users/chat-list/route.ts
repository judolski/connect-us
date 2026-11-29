import { statusCodes } from "@/constants/error";
import { connectToDatabase } from "@/lib/db";
import { ChatList } from "@/models/chatList";
import { ResponseBody } from "@/utils/apiResponse";
import { extractUserInfoFromToken } from "@/utils/auth";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import Pusher from "pusher";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
  useTLS: true,
});

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  await connectToDatabase();

  try {
    const userInfo = await extractUserInfoFromToken(req);
    const { id } = userInfo;
    const myIdStr = String(id);
    const myObjectId = new mongoose.Types.ObjectId(myIdStr);

    const { Message } = await import("@/models/message");

    const chatList = await ChatList.find({
      $or: [{ userA: myObjectId }, { userB: myObjectId }],
      // Only show conversations not deleted by this user
      deletedFor: { $ne: myObjectId },
    })
      .populate({
        path: "userA",
        select: "-__v",
      })
      .populate({
        path: "userB",
        select: "-__v",
      })
      .populate({
        path: "lastMessage",
        select: "message isRead isDelivered isDeleted senderId createdAt -__v",
      });

    const formattedChatList = await Promise.all(
      chatList.map(async (chat) => {
        const { userA, userB, lastMessage } = chat;
        const userAId = String(userA?._id || userA?.id || userA || "");
        const participant = userAId === myIdStr ? userB : userA;

        const participantId = participant?._id || participant?.id;
        const participantObjectId = participantId
          ? new mongoose.Types.ObjectId(participantId.toString())
          : null;

        let participantObj = participant;
        if (participant) {
          const rawPart =
            typeof (participant as any).toObject === "function"
              ? (participant as any).toObject()
              : { ...participant };
          const lastSeenTime = rawPart.lastSeen
            ? new Date(rawPart.lastSeen).getTime()
            : 0;
          const twoMinutesAgo = Date.now() - 2 * 60 * 1000;
          if (
            (rawPart.status === "online" || rawPart.status === "away") &&
            lastSeenTime < twoMinutesAgo
          ) {
            rawPart.status = "offline";
          }
          participantObj = rawPart;
        }

        const unreadCount = participantObjectId
          ? await Message.countDocuments({
              senderId: participantObjectId,
              receiverId: myObjectId,
              isRead: false,
              isDeleted: { $ne: true },
              deletedFor: { $ne: myObjectId },
            })
          : 0;

        return {
          id: chat._id ? chat._id.toString() : chat.id,
          participant: participantObj,
          lastMessage,
          unreadCount,
        };
      })
    );

    formattedChatList.sort((a, b) => {
      const timeA = a.lastMessage?.createdAt
        ? new Date(a.lastMessage.createdAt).getTime()
        : 0;
      const timeB = b.lastMessage?.createdAt
        ? new Date(b.lastMessage.createdAt).getTime()
        : 0;
      return timeB - timeA;
    });

    const response = NextResponse.json(
      ResponseBody(statusCodes.OK, formattedChatList)
    );
    response.headers.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0"
    );
    return response;
  } catch (error) {
    console.log(error);
    return NextResponse.json(ResponseBody(statusCodes.INTERNAL_SERVER_ERROR));
  }
}

/**
 * DELETE /api/users/chat-list?withUserId=TARGET_USER_ID
 * Soft-deletes a conversation for the current user only (adds their ID to deletedFor).
 * The other party still sees the conversation.
 */
export async function DELETE(req: Request) {
  await connectToDatabase();

  try {
    const userInfo = await extractUserInfoFromToken(req);
    const { id } = userInfo;
    const myIdStr = String(id);
    const myObjectId = new mongoose.Types.ObjectId(myIdStr);

    const { searchParams } = new URL(req.url);
    const withUserId = searchParams.get("withUserId");

    if (!withUserId || !mongoose.Types.ObjectId.isValid(withUserId)) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "withUserId is required"),
        { status: 400 }
      );
    }

    const withObjectId = new mongoose.Types.ObjectId(withUserId);

    // Find the chat list entry between the two users (userA/userB is order-independent)
    const chatEntry = await ChatList.findOne({
      $or: [
        { userA: myObjectId, userB: withObjectId },
        { userA: withObjectId, userB: myObjectId },
      ],
    });

    if (!chatEntry) {
      return NextResponse.json(
        ResponseBody(statusCodes.NOT_FOUND, null, "Conversation not found"),
        { status: 404 }
      );
    }

    // Add current user to deletedFor (if not already there)
    await ChatList.updateOne(
      { _id: chatEntry._id },
      { $addToSet: { deletedFor: myObjectId } }
    );

    // Notify current user's active sessions/tabs in real time
    await pusher
      .trigger(`private-chat-${myIdStr}`, "chat-list-removed", {
        chatId: chatEntry._id.toString(),
        withUserId,
      })
      .catch(() => {});

    return NextResponse.json(
      ResponseBody(statusCodes.OK, { deleted: true })
    );
  } catch (error) {
    console.error("DELETE /api/users/chat-list error:", error);
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR),
      { status: 500 }
    );
  }
}
