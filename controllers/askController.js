import { StatusCodes } from "http-status-codes";
import AskCount from "../models/AskCountModel.js";
import { ApiResponse } from "../utils/apiResponse.js";

const DAILY_TOTAL = 100;
const DAILY_PER_VISITOR = 15;
const KEEP_MS = 2 * 24 * 60 * 60 * 1000;

const addOne = async (id) => {
  const add = () =>
    AskCount.findOneAndUpdate(
      { _id: id },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + KEEP_MS) } },
      { new: true, upsert: true }
    );
  try {
    return (await add()).count;
  } catch (error) {
    // Two first questions at once can both try to create the document
    if (error?.code !== 11000) throw error;
    return (await add()).count;
  }
};

// Counts one question, or refuses it when today's limit (UTC) is used up.
// `visitor` is a hash, so no address is stored.
export const countQuestionController = async (req, res) => {
  const visitor = req.body?.visitor;
  if (typeof visitor !== "string" || !/^[a-f0-9]{64}$/.test(visitor)) {
    return ApiResponse.error(res, null, {
      message: "Invalid visitor",
      status: StatusCodes.BAD_REQUEST,
      log: false,
    });
  }
  const refuse = (message) =>
    ApiResponse.error(res, null, { message, status: StatusCodes.TOO_MANY_REQUESTS, log: false });
  const totalUsed = "The assistant has reached its limit for today. Please come back tomorrow.";
  const day = new Date().toISOString().slice(0, 10);
  try {
    // Checked before writing, so a flood of made-up visitors can't fill the database
    const total = await AskCount.findById(`${day}:total`);
    if (total?.count >= DAILY_TOTAL) return refuse(totalUsed);
    if ((await addOne(`${day}:${visitor}`)) > DAILY_PER_VISITOR) {
      return refuse("You've reached today's question limit. Please come back tomorrow.");
    }
    if ((await addOne(`${day}:total`)) > DAILY_TOTAL) return refuse(totalUsed);
    return ApiResponse.success(res, { message: "Question counted" });
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error counting the question" });
  }
};
