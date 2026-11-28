import mongoose, { Schema } from "mongoose";

const UploadedFileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

export const UploadedFile =
  mongoose.models.UploadedFile ||
  mongoose.model("UploadedFile", UploadedFileSchema);
