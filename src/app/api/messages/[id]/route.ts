import { statusCodes } from "@/constants/error";
import { connectToDatabase } from "@/lib/db";
import { Message } from "@/models/message";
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

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await connectToDatabase();

  try {
    const userInfo = await extractUserInfoFromToken(req);
    const { id: currentUserId } = userInfo;

    const { id: messageId } = await params;
    if (!messageId || !mongoose.Types.ObjectId.isValid(messageId)) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Invalid message ID"),
        { status: 400 }
      );
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return NextResponse.json(
        ResponseBody(statusCodes.NOT_FOUND, null, "Message not found"),
        { status: 404 }
      );
    }

    // Only the sender can delete the message
    const msgSenderId = String(msg.senderId);
    if (msgSenderId !== String(currentUserId)) {
      return NextResponse.json(
        ResponseBody(statusCodes.FORBIDDEN, null, "You can only delete your own messages"),
        { status: 403 }
      );
    }

    // Soft-delete: set isDeleted = true, clear message content
    msg.isDeleted = true;
    msg.message = "";
    msg.attachments = [];
    await msg.save();

    // Notify both sides in real time via Pusher
    const receiverId = String(msg.receiverId);
    const sortedIds = [String(currentUserId), receiverId].sort();
    const channelName = `private-chat-${sortedIds[0]}-${sortedIds[1]}`;

    await pusher.trigger(channelName, "message-deleted", {
      messageId: messageId,
    });

    return NextResponse.json(ResponseBody(statusCodes.OK, { messageId }));
  } catch (error) {
    console.error("DELETE /api/messages/[id] error:", error);
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR),
      { status: 500 }
    );
  }
}
