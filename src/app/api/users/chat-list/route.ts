import { statusCodes } from "@/constants/error";
import { connectToDatabase } from "@/lib/db";
import { ChatList } from "@/models/chatList";
import { Message } from "@/models/message";
import { ResponseBody } from "@/utils/apiResponse";
import { extractUserInfoFromToken } from "@/utils/auth";
import mongoose from "mongoose";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  await connectToDatabase();

  try {
    const userInfo = await extractUserInfoFromToken(req);
    const { id } = userInfo;
    const myIdStr = String(id);
    const myObjectId = new mongoose.Types.ObjectId(myIdStr);

    const chatList = await ChatList.find({
      $or: [{ userA: myObjectId }, { userB: myObjectId }],
    })
      .populate({
        path: "userA",
        select: "-isDeleted -__v",
      })
      .populate({
        path: "userB",
        select: "-isDeleted -__v",
      })
      .populate({
        path: "lastMessage",
        select: "message isRead isDelivered senderId createdAt -__v",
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
