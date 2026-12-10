import { Router } from "express";
import { DashboardController } from "../controllers/dashboardController";
import { authMiddleware, adminMiddleware } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";

export const dashboardRoutes = Router();

// Admin Dashboard Statistics
dashboardRoutes.get(
  "/admin/stats",
  authMiddleware,
  adminMiddleware,
  asyncHandler(DashboardController.getAdminStats),
);

// User Dashboard Statistics
dashboardRoutes.get(
  "/user/stats",
  authMiddleware,
  asyncHandler(DashboardController.getUserStats),
);

// Admin Recent Tasks
dashboardRoutes.get(
  "/admin/recent-tasks",
  authMiddleware,
  adminMiddleware,
  asyncHandler(DashboardController.getRecentTasks),
);