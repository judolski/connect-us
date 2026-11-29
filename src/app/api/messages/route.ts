import { statusCodes } from "@/constants/error";
import { connectToDatabase } from "@/lib/db";
import { ChatList } from "@/models/chatList";
import { Message } from "@/models/message";
import { User } from "@/models/user";
import { UserBlocking } from "@/models/userBlocking";
import { ResponseBody } from "@/utils/apiResponse";
import { extractUserInfoFromToken } from "@/utils/auth";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import Pusher from "pusher";
import { sendPushToUser } from "@/lib/webPush";

// Initialize Pusher with your credentials
const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
  useTLS: true,
});

export async function GET(req: Request) {
  await connectToDatabase();
  const { searchParams } = new URL(req.url);
  const userB = searchParams.get("receiverId");
  try {
    const userInfo = await extractUserInfoFromToken(req);
    const { id } = userInfo;
    const UserA = id;
    const userAObjectId = new mongoose.Types.ObjectId(String(UserA));
    const response: ResponseModel[] = await Message.find({
      $or: [
        { senderId: UserA, receiverId: userB },
        { senderId: userB, receiverId: UserA },
      ],
      // Exclude messages deleted for current user
      deletedFor: { $ne: userAObjectId },
    })
      .sort({ createdAt: 1 })
      .populate({ path: "senderId", select: "-__v -password" })
      .populate({ path: "receiverId", select: "-__v -password" })
      .populate({ path: "replyTo", select: "message senderId createdAt isDeleted" });

    return NextResponse.json(ResponseBody(statusCodes.OK, response));
  } catch (e) {
    console.log(e);
    return NextResponse.json(ResponseBody(statusCodes.INTERNAL_SERVER_ERROR));
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    Object.entries(body).forEach(([key, value]) => {
      if (typeof value === "string") {
        body[key] = value.trim();
      }
    });

    const { senderId, receiverId, socketId, replyToId } = body;

    const senderObjId = new mongoose.Types.ObjectId(senderId.toString());
    const receiverObjId = new mongoose.Types.ObjectId(receiverId.toString());

    // Check if either user has blocked the other
    const isBlocked = await UserBlocking.findOne({
      $or: [
        { userId: senderObjId, blockedUserId: receiverObjId },
        { userId: receiverObjId, blockedUserId: senderObjId },
      ],
    });

    if (isBlocked) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.FORBIDDEN,
          null,
          "Cannot send message: this user is blocked"
        ),
        { status: 403 }
      );
    }

    const sortedIds = [senderId, receiverId].sort(); // sorts alphabetically
    const channelName = `private-chat-${sortedIds[0]}-${sortedIds[1]}`;

    const recipient = await User.findById(receiverId).select("status").lean<{ status?: string }>();
    if (recipient?.status === "online") {
      body.isDelivered = true;
    }

    // If a replyToId is provided, attach it to the message
    if (replyToId && mongoose.Types.ObjectId.isValid(replyToId)) {
      body.replyTo = new mongoose.Types.ObjectId(replyToId);
    }

    const saved = await Message.create(body);
    const populatedMsg = await Message.findById(saved._id)
      .populate({ path: "senderId", select: "-__v" })
      .populate({ path: "receiverId", select: "-__v" })
      .populate({ path: "replyTo", select: "message senderId createdAt isDeleted" });

    const eventName = "new-message";
    await pusher.trigger(channelName, eventName, populatedMsg, {
      socket_id: socketId,
    });
    //Prevents duplicate conversations between same users.
    const [userA, userB] =
      senderId.toString() < receiverId.toString()
        ? [senderId, receiverId]
        : [receiverId, senderId];

    const chat = await ChatList.findOneAndUpdate(
      {
        userA: new mongoose.Types.ObjectId(userA),
        userB: new mongoose.Types.ObjectId(userB),
      },
      {
        $set: { userA, userB, lastMessage: saved._id },
        // Remove both sender and receiver from deletedFor so conversation reappears for both
        $pull: {
          deletedFor: {
            $in: [senderObjId, receiverObjId],
          },
        },
      },
      { upsert: true, new: true, strict: false }
    )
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

    // Calculate the accurate total unread count for receiver from this sender
    const realUnreadCount = await Message.countDocuments({
      senderId: new mongoose.Types.ObjectId(senderId),
      receiverId: new mongoose.Types.ObjectId(receiverId),
      isRead: false,
      isDeleted: { $ne: true },
    });

    const senderObj = populatedMsg.senderId?.toObject
      ? populatedMsg.senderId.toObject({ virtuals: true })
      : populatedMsg.senderId;

    const formattedChat = {
      id: chat._id ? chat._id.toString() : chat.id,
      participant: {
        ...senderObj,
        id: populatedMsg.senderId?._id?.toString() || populatedMsg.senderId?.id,
        _id: populatedMsg.senderId?._id?.toString() || populatedMsg.senderId?.id,
      },
      lastMessage: chat.lastMessage,
      unreadCount: realUnreadCount,
    };

    const chatListChannelName = `private-chat-${receiverId.toString()}`;
    await pusher.trigger(chatListChannelName, "chat-list", formattedChat);

    // Send Web Push notification so minimized/closed iOS & Android PWAs receive it
    const senderName =
      [senderObj?.firstName, senderObj?.lastName].filter(Boolean).join(" ") ||
      "New Message";
    const pushBody =
      populatedMsg.message?.trim() ||
      (populatedMsg.attachments?.length ? "Sent an attachment" : "New message");

    await sendPushToUser(receiverId.toString(), {
      title: senderName,
      body: pushBody,
      url: "/chat-list",
      tag: `connectus-msg-${senderId.toString()}`,
    });

    return NextResponse.json(ResponseBody(statusCodes.OK, populatedMsg));
  } catch (error: any) {
    console.error("Error triggering Pusher event:", error);
    return NextResponse.json(
      ResponseBody(
        statusCodes.INTERNAL_SERVER_ERROR,
        null,
        `Internal Server Error, ${error}`
      )
    );
  }
}
