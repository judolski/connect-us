import mongoose, { Schema } from "mongoose";
import "./user";

const ChatListSchema = new mongoose.Schema(
  {
    userA: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userB: { type: Schema.Types.ObjectId, ref: "User", required: true },
    lastMessage: {
      type: Schema.Types.ObjectId,
      ref: "Message",
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    // Per-user soft-delete: array of user IDs who deleted this conversation
    deletedFor: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

ChatListSchema.index({ userA: 1, userB: 1 }, { unique: true }); // Prevent duplicates

ChatListSchema.pre("find", function (next) {
  this.select("-__v -password");
  next();
});

ChatListSchema.pre("findOne", function (next) {
  this.select("-__v -password");
  next();
});

export const ChatList =
  mongoose.models.ChatList || mongoose.model("ChatList", ChatListSchema);
