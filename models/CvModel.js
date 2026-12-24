import { Schema, model } from "mongoose";

// One document holds the current CV. The PDF is small, so it lives in the
// database and needs no separate file storage.
const cvSchema = new Schema(
  {
    _id: { type: String, default: "current" },
    fileName: { type: String, required: true, trim: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

const Cv = model("Cv", cvSchema);

export default Cv;
