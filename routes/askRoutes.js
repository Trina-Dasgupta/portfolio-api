import express from "express";
import { countQuestionController } from "../controllers/askController.js";

const askRouter = express.Router();

askRouter.post("/count", countQuestionController);

export default askRouter;
