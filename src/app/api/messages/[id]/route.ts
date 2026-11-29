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
    const currentUserObjId = new mongoose.Types.ObjectId(String(currentUserId));

    const { id: messageId } = await params;
    if (!messageId || !mongoose.Types.ObjectId.isValid(messageId)) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Invalid message ID"),
        { status: 400 }
      );
    }

    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") || "everyone"; // "everyone" | "for_me"

    const msg = await Message.findById(messageId);
    if (!msg) {
      return NextResponse.json(
        ResponseBody(statusCodes.NOT_FOUND, null, "Message not found"),
        { status: 404 }
      );
    }

    const msgSenderId = String(msg.senderId);
    const msgReceiverId = String(msg.receiverId);
    const isSender = msgSenderId === String(currentUserId);
    const isReceiver = msgReceiverId === String(currentUserId);

    if (!isSender && !isReceiver) {
      return NextResponse.json(
        ResponseBody(statusCodes.FORBIDDEN, null, "Unauthorized"),
        { status: 403 }
      );
    }

    if (mode === "for_me") {
      // "Delete for me": add current user to msg.deletedFor
      await Message.updateOne(
        { _id: msg._id },
        { $addToSet: { deletedFor: currentUserObjId } }
      );

      return NextResponse.json(
        ResponseBody(statusCodes.OK, { messageId, mode: "for_me" })
      );
    }

    // mode === "everyone"
    // Only the sender can delete for everyone
    if (!isSender) {
      return NextResponse.json(
        ResponseBody(statusCodes.FORBIDDEN, null, "Only the sender can delete for everyone"),
        { status: 403 }
      );
    }

    // Condition check for Delete for Everyone:
    // "if the recipient has not read the message, delete for everyone will appear,
    // but if the recipient has read the message and time is more than 2 mins, show only delete for me"
    const diffMs = Date.now() - new Date(msg.createdAt).getTime();
    const twoMinutesMs = 2 * 60 * 1000;
    if (msg.isRead && diffMs > twoMinutesMs) {
      return NextResponse.json(
        ResponseBody(
          statusCodes.BAD_REQUEST,
          null,
          "Cannot delete for everyone: message was read more than 2 minutes ago"
        ),
        { status: 400 }
      );
    }

    // Soft-delete: set isDeleted = true, clear message content
    msg.isDeleted = true;
    msg.message = "";
    msg.attachments = [];
    await msg.save();

    // Notify both sides in real time via Pusher
    const sortedIds = [String(currentUserId), msgReceiverId].sort();
    const channelName = `private-chat-${sortedIds[0]}-${sortedIds[1]}`;

    await pusher.trigger(channelName, "message-deleted", {
      messageId: messageId,
      mode: "everyone",
    });

    return NextResponse.json(
      ResponseBody(statusCodes.OK, { messageId, mode: "everyone" })
    );
  } catch (error) {
    console.error("DELETE /api/messages/[id] error:", error);
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR),
      { status: 500 }
    );
  }
}

export async function PATCH(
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

    const body = await req.json();
    const newText = typeof body.message === "string" ? body.message.trim() : "";
    if (!newText) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Message text cannot be empty"),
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

    // Only the sender can edit
    const msgSenderId = String(msg.senderId);
    if (msgSenderId !== String(currentUserId)) {
      return NextResponse.json(
        ResponseBody(statusCodes.FORBIDDEN, null, "You can only edit your own messages"),
        { status: 403 }
      );
    }

    // Check if deleted
    if (msg.isDeleted) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Cannot edit a deleted message"),
        { status: 400 }
      );
    }

    // Condition: recipient has not read it (isRead === false)
    if (msg.isRead) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Cannot edit message: recipient has already read it"),
        { status: 400 }
      );
    }

    // Condition: not more than 3 minutes since creation
    const createdAtTime = new Date(msg.createdAt).getTime();
    const diffMs = Date.now() - createdAtTime;
    const maxEditWindowMs = 3 * 60 * 1000; // 3 minutes

    if (diffMs > maxEditWindowMs) {
      return NextResponse.json(
        ResponseBody(statusCodes.BAD_REQUEST, null, "Cannot edit message: edit window expired (3 minutes limit)"),
        { status: 400 }
      );
    }

    // Update message
    msg.message = newText;
    msg.isEdited = true;
    msg.editedAt = new Date();
    await msg.save();

    const populatedMsg = await Message.findById(messageId)
      .populate({ path: "senderId", select: "-__v" })
      .populate({ path: "receiverId", select: "-__v" })
      .populate({ path: "replyTo", select: "message senderId createdAt isDeleted" });

    // Notify both users in real-time via Pusher
    const receiverId = String(msg.receiverId);
    const sortedIds = [String(currentUserId), receiverId].sort();
    const channelName = `private-chat-${sortedIds[0]}-${sortedIds[1]}`;

    await pusher.trigger(channelName, "message-edited", populatedMsg);

    return NextResponse.json(ResponseBody(statusCodes.OK, populatedMsg));
  } catch (error) {
    console.error("PATCH /api/messages/[id] error:", error);
    return NextResponse.json(
      ResponseBody(statusCodes.INTERNAL_SERVER_ERROR),
      { status: 500 }
    );
  }
}
