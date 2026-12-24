import { Schema, model } from "mongoose";

// How many questions the site's assistant was asked in a day: one document for
// the total and one per visitor. MongoDB deletes them once they expire.
const askCountSchema = new Schema({
  _id: { type: String },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, index: { expires: 0 } },
});

const AskCount = model("AskCount", askCountSchema);

export default AskCount;
