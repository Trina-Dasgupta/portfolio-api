import express from "express";
import { countQuestionController, saveAnswerController } from "../controllers/askController.js";

const askRouter = express.Router();

askRouter.post("/count", countQuestionController);

askRouter.put("/:id/answer", saveAnswerController);

export default askRouter;
