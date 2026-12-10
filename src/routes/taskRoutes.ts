import { Router } from "express";
import { TaskController } from "../controllers/taskController";
import { validate } from "../middleware/validate";
import { authMiddleware } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";

import {
  createTaskSchema,
  updateTaskSchema,
  taskIdParamSchema,
  taskQuerySchema,
  taskActiveSchema,
} from "../dto/task.dto";

export const taskRoutes = Router();

taskRoutes.use(authMiddleware);

taskRoutes.get(
  "/",
  validate(taskQuerySchema, "query"),
  asyncHandler(TaskController.getAll),
);

taskRoutes.get(
  "/:id",
  validate(taskIdParamSchema, "params"),
  asyncHandler(TaskController.getById),
);

taskRoutes.post(
  "/",
  validate(createTaskSchema),
  asyncHandler(TaskController.create),
);

taskRoutes.put(
  "/:id",
  validate(taskIdParamSchema, "params"),
  validate(updateTaskSchema),
  asyncHandler(TaskController.update),
);

taskRoutes.patch(
  "/:id/active",
  validate(taskIdParamSchema, "params"),
  validate(taskActiveSchema),
  asyncHandler(TaskController.setActive),
);