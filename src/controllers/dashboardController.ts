import { Request, Response } from "express";
import { DashboardService } from "../services/dashboardService";
import { sendSuccess } from "../utils/response";
import { createLogger } from "../utils/logger";

const logger = createLogger("DashboardController");

export class DashboardController {
  static async getAdminStats(req: Request, res: Response): Promise<void> {
    const stats = await DashboardService.getAdminStats();

    logger.info("Admin dashboard statistics requested", {
      userId: req.user?.userId,
    });

    sendSuccess(
      res,
      stats,
      "Admin dashboard statistics retrieved successfully",
    );
  }

  static async getUserStats(req: Request, res: Response): Promise<void> {
    const userId = req.user!.userId;

    const stats = await DashboardService.getUserStats(userId);

    logger.info("User dashboard statistics requested", {
      userId,
    });

    sendSuccess(res, stats, "User dashboard statistics retrieved successfully");
  }

  static async getRecentTasks(req: Request, res: Response): Promise<void> {
    const tasks = await DashboardService.getRecentTasks();

    logger.info("Admin recent tasks requested", {
      userId: req.user?.userId,
    });

    sendSuccess(res, tasks, "Recent tasks retrieved successfully");
  }
}