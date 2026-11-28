/**
 * Typing Indicator Model
 * Tracks when users are typing in conversations
 */

import mongoose, { Schema } from "mongoose";

const TypingIndicatorSchema = new mongoose.Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    receiverId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 5 * 1000), // 5 seconds TTL
      index: { expires: 0 }, // Auto-delete after expiration
    },
  },
  { timestamps: true }
);

// Composite index for efficient queries
TypingIndicatorSchema.index({ userId: 1, receiverId: 1 });

export const TypingIndicator =
  mongoose.models.TypingIndicator ||
  mongoose.model("TypingIndicator", TypingIndicatorSchema);
