import { StatusCodes } from "http-status-codes";
import AskCount from "../models/AskCountModel.js";
import AskLog from "../models/AskLogModel.js";
import { ApiResponse } from "../utils/apiResponse.js";

const DAILY_TOTAL = 100;
const DAILY_PER_VISITOR = 15;
const KEEP_MS = 2 * 24 * 60 * 60 * 1000;
const MAX_QUESTION = 300;
const MAX_ANSWER = 8000;
const MAX_SOURCES = 20;
const ANSWER_WITHIN_MS = 5 * 60 * 1000;
const PAGE_SIZE = 25;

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

// Saves the question and returns the id its answer is saved under. A visitor
// still gets an answer when saving fails.
const saveQuestion = async (question) => {
  if (typeof question !== "string" || !question.trim()) return null;
  try {
    const log = await AskLog.create({ question: question.trim().slice(0, MAX_QUESTION) });
    return log._id;
  } catch (error) {
    console.error("Saving a question failed:", error.message);
    return null;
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
    return ApiResponse.success(res, {
      message: "Question counted",
      data: { id: await saveQuestion(req.body.question) },
    });
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error counting the question" });
  }
};

const numberOrNull = (value) => (Number.isFinite(value) && value >= 0 ? value : null);

// Adds the answer to a saved question. This works once, shortly after asking,
// and only with the id, which visitors never see.
export const saveAnswerController = async (req, res) => {
  const { answer, sources, status, totalMs, cost } = req.body ?? {};
  try {
    const result = await AskLog.updateOne(
      {
        _id: String(req.params.id),
        status: "pending",
        createdAt: { $gt: new Date(Date.now() - ANSWER_WITHIN_MS) },
      },
      {
        answer: typeof answer === "string" ? answer.slice(0, MAX_ANSWER) : "",
        sources: (Array.isArray(sources) ? sources : [])
          .filter((title) => typeof title === "string")
          .slice(0, MAX_SOURCES)
          .map((title) => title.slice(0, 200)),
        status: status === "answered" ? "answered" : "failed",
        totalMs: numberOrNull(totalMs),
        cost: numberOrNull(cost),
      }
    );
    if (!result.matchedCount) {
      return ApiResponse.error(res, null, {
        message: "Question not found",
        status: StatusCodes.NOT_FOUND,
        log: false,
      });
    }
    return ApiResponse.success(res, { message: "Answer saved" });
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error saving the answer" });
  }
};

export const getQuestionsController = async (req, res) => {
  const page = Math.min(Math.max(Number.parseInt(req.query.page, 10) || 1, 1), 10000);
  try {
    const [questions, total] = await Promise.all([
      AskLog.find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      AskLog.countDocuments(),
    ]);
    return ApiResponse.success(res, {
      data: { questions, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) },
    });
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error fetching questions" });
  }
};

export const deleteQuestionController = async (req, res) => {
  try {
    const result = await AskLog.deleteOne({ _id: String(req.params.id) });
    if (!result.deletedCount) {
      return ApiResponse.error(res, null, {
        message: "Question not found",
        status: StatusCodes.NOT_FOUND,
        log: false,
      });
    }
    return ApiResponse.success(res, { message: "Question deleted" });
  } catch (error) {
    return ApiResponse.error(res, error, { message: "Error deleting the question" });
  }
};
