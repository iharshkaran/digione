import express from "express"
import { generateListing, getAIAnalytics, getAIStatus } from "../controllers/ai.controller.js";
import { getLearningPath, getProductAssistantAnswer } from "../controllers/assistant.controller.js";

const aiRouter = express.Router();

aiRouter.get("/status", getAIStatus);
aiRouter.post("/listing", generateListing);

aiRouter.post(
  "/analytics",
  getAIAnalytics
);

aiRouter.post("/assistant", getProductAssistantAnswer);
aiRouter.post("/learning-path", getLearningPath);

export default aiRouter;
