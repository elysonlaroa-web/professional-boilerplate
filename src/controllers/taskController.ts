import { Request, Response } from "express";
import { TaskService } from "../services/taskService";
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  createPaginationMeta,
} from "../utils/response";
import { BadRequestError } from "../utils/error";
import { createLogger } from "../utils/logger";

const logger = createLogger("TaskController");

export class TaskController {
  static async getAll(req: Request, res: Response): Promise<void> {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      priority,
      userId,
      userStatus,
      sort = "createdAt",
      order = "DESC",
    } = req.query;

    const currentPage = Number(page);
    const pageLimit = Number(limit);
    const currentUserId = req.user!.userId;
    const isAdmin = req.user!.role === "admin";

    const allowedSortFields = [
      "id",
      "title",
      "status",
      "priority",
      "dueDate",
      "createdAt",
    ];

    const sortValue = String(sort);
    const sortField = allowedSortFields.includes(sortValue)
      ? sortValue
      : "createdAt";

    const sortOrder = String(order).toUpperCase() === "ASC" ? "ASC" : "DESC";

    const accountStatus =
      userStatus === "active" || userStatus === "disabled"
        ? userStatus
        : undefined;

    const assignedUserId =
      userId !== undefined && userId !== "" ? Number(userId) : undefined;

    if (
      assignedUserId !== undefined &&
      (!Number.isInteger(assignedUserId) || assignedUserId <= 0)
    ) {
      throw new BadRequestError("Invalid assigned user ID");
    }

    const [tasks, total] = await TaskService.findAll(
      {
        page: currentPage,
        limit: pageLimit,
        search: search ? String(search) : undefined,
        status: status as "pending" | "in_progress" | "completed" | undefined,
        priority: priority as "low" | "medium" | "high" | undefined,
        userId: assignedUserId,
        userStatus: accountStatus,
        sort: sortField as
          | "id"
          | "title"
          | "status"
          | "priority"
          | "dueDate"
          | "createdAt",
        order: sortOrder,
      },
      currentUserId,
      isAdmin,
    );

    const meta = createPaginationMeta(total, currentPage, pageLimit);

    logger.info("Tasks retrieved", {
      userId: currentUserId,
      isAdmin,
      assignedUserId,
      userStatus: accountStatus,
      total,
    });

    sendPaginated(res, tasks, meta);
  }

  static async getById(req: Request, res: Response): Promise<void> {
    const id = Number(req.params.id);
    const currentUserId = req.user!.userId;
    const isAdmin = req.user!.role === "admin";

    const task = await TaskService.findById(id, currentUserId, isAdmin);

    sendSuccess(res, task, "Task retrieved successfully");
  }

  static async create(req: Request, res: Response): Promise<void> {
    const currentUserId = req.user!.userId;
    const isAdmin = req.user!.role === "admin";

    const task = await TaskService.create(req.body, currentUserId, isAdmin);

    logger.info("Task created", {
      taskId: task.id,
      userId: currentUserId,
    });

    sendCreated(res, task, "Task created successfully");
  }

  static async update(req: Request, res: Response): Promise<void> {
    const id = Number(req.params.id);
    const currentUserId = req.user!.userId;
    const isAdmin = req.user!.role === "admin";

    const task = await TaskService.update(id, req.body, currentUserId, isAdmin);

    logger.info("Task updated", {
      taskId: id,
      userId: currentUserId,
    });

    sendSuccess(res, task, "Task updated successfully");
  }

  // ENABLE OR DISABLE TASK
  static async setActive(req: Request, res: Response): Promise<void> {
    const id = Number(req.params.id);
    const currentUserId = req.user!.userId;
    const isAdmin = req.user!.role === "admin";
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      throw new BadRequestError("isActive must be true or false");
    }

    const task = await TaskService.setActive(
      id,
      isActive,
      currentUserId,
      isAdmin,
    );

    logger.info("Task activation changed", {
      taskId: id,
      isActive,
      userId: currentUserId,
    });

    sendSuccess(
      res,
      task,
      isActive ? "Task enabled successfully" : "Task disabled successfully",
    );
  }
}