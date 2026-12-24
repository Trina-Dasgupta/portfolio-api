import { randomUUID } from "node:crypto";
import { Schema, model } from "mongoose";

// A question visitors asked the site's assistant, and what it answered.
// Nothing about who asked is stored.
const askLogSchema = new Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    question: { type: String, required: true },
    answer: { type: String, default: "" },
    // Titles of the pages and CV sections the answer cites
    sources: { type: [String], default: [] },
    status: { type: String, enum: ["pending", "answered", "failed"], default: "pending" },
    totalMs: { type: Number, default: null },
    cost: { type: Number, default: null },
  },
  { timestamps: true }
);

askLogSchema.index({ createdAt: -1 });

const AskLog = model("AskLog", askLogSchema);

export default AskLog;
