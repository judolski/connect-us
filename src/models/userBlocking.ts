/**
 * User Blocking Model
 * Manages blocked users and prevents communication
 */

import mongoose, { Schema } from "mongoose";

const UserBlockingSchema = new mongoose.Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    blockedUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    reason: {
      type: String,
      enum: ["spam", "harassment", "inappropriate", "other"],
      default: "other",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Prevent duplicate blocks
UserBlockingSchema.index({ userId: 1, blockedUserId: 1 }, { unique: true });

// Pre hooks to exclude __v and isDeleted
UserBlockingSchema.pre("find", function (next) {
  this.select("-__v");
  this.where({ isDeleted: false });
  next();
});

UserBlockingSchema.pre("findOne", function (next) {
  this.select("-__v");
  this.where({ isDeleted: false });
  next();
});

export const UserBlocking =
  mongoose.models.UserBlocking ||
  mongoose.model("UserBlocking", UserBlockingSchema);
