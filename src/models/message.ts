import mongoose, { Schema } from "mongoose";
import "./user";

const MessageSchema = new mongoose.Schema(
  {
    senderId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    message: { type: String, default: "" },
    attachments: [
      {
        url: { type: String, required: true },
        type: { type: String, required: true }, // mime type
        name: { type: String, required: true },
        size: { type: Number, required: true },
      },
    ],
    isDelivered: { type: Boolean, default: false },
    isRead: { type: Boolean, default: false },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    // Array of user IDs who deleted this message for themselves ("Delete for me")
    deletedFor: [{ type: Schema.Types.ObjectId, ref: "User" }],
    // Reply-to: reference to the message being replied to
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
    isEdited: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Pre hooks to exclude __v but INCLUDE isDeleted so the client can render deleted placeholders
MessageSchema.pre("find", function (next) {
  this.select("-__v");
  next();
});

MessageSchema.pre("findOne", function (next) {
  this.select("-__v");
  next();
});

// Indexing to improve query performance
MessageSchema.index({ senderId: 1, createdAt: -1 });
MessageSchema.index({ receiverId: 1, createdAt: -1 });

// Model Export
export const Message =
  mongoose.models.Message || mongoose.model("Message", MessageSchema);
