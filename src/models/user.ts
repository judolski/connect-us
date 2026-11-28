import mongoose, { Schema } from "mongoose";
import "./role";

const UserSchema = new mongoose.Schema(
  {
    firstName: { type: String, default: "", required: false },
    lastName: { type: String, default: "", required: false },
    phoneNumber: { type: String, unique: true, required: true },
    email: { type: String, required: false },
    password: { type: String, default: null, required: false },
    resetPasswordToken: { type: String, default: null },
    resetPasswordExpires: { type: Date, default: null },
    profileImage: {
      type: String,
      default: null,
      required: false,
    },
    roleId: {
      type: Schema.Types.ObjectId,
      ref: "Role",
      required: true,
    },
    status: {
      type: String,
      enum: ["online", "away", "offline", "active", "inactive", "blocked"],
      default: "offline",
    },
    lastSeen: {
      type: Date,
      default: new Date(),
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

UserSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: "string" } },
  }
);
// UserSchema.index({ phoneNumber: 1 });
UserSchema.index({ roleId: 1 });
UserSchema.index({ status: 1, isDeleted: 1 });

export const User = mongoose.models.User || mongoose.model("User", UserSchema);
