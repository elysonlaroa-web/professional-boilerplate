import { AppDataSource } from "../config/data-source";
import { User } from "../entities/User";
import { Task } from "../entities/Task";
import { createLogger } from "../utils/logger";

const logger = createLogger("DashboardService");

const userRepository = AppDataSource.getRepository(User);
const taskRepository = AppDataSource.getRepository(Task);

export class DashboardService {
  static async getAdminStats() {
    const [
      totalUsers,
      activeUsers,
      inactiveUsers,
      adminUsers,
      regularUsers,
      totalTasks,
      pendingTasks,
      inProgressTasks,
      completedTasks,
      lowPriorityTasks,
      mediumPriorityTasks,
      highPriorityTasks,
      overdueTasks,
    ] = await Promise.all([
      // USER STATISTICS
      userRepository.count(),

      userRepository.count({
        where: { isActive: true },
      }),

      userRepository.count({
        where: { isActive: false },
      }),

      userRepository.count({
        where: { role: "admin" },
      }),

      userRepository.count({
        where: { role: "user" },
      }),

      // TASK STATISTICS
      taskRepository.count(),

      taskRepository.count({
        where: { status: "pending" },
      }),

      taskRepository.count({
        where: { status: "in_progress" },
      }),

      taskRepository.count({
        where: { status: "completed" },
      }),

      // PRIORITY STATISTICS
      taskRepository.count({
        where: { priority: "low" },
      }),

      taskRepository.count({
        where: { priority: "medium" },
      }),

      taskRepository.count({
        where: { priority: "high" },
      }),

      // OVERDUE TASKS
      taskRepository
        .createQueryBuilder("task")
        .where("task.dueDate < CURDATE()")
        .andWhere("task.status != :status", {
          status: "completed",
        })
        .getCount(),
    ]);

    const stats = {
      users: {
        total: totalUsers,
        active: activeUsers,
        inactive: inactiveUsers,
        admins: adminUsers,
        regularUsers,
      },

      tasks: {
        total: totalTasks,
        pending: pendingTasks,
        inProgress: inProgressTasks,
        completed: completedTasks,
        overdue: overdueTasks,
      },

      priorities: {
        low: lowPriorityTasks,
        medium: mediumPriorityTasks,
        high: highPriorityTasks,
      },
    };

    logger.info("Admin dashboard statistics retrieved");

    return stats;
  }

  static async getUserStats(userId: number) {
    const [
      totalTasks,
      pendingTasks,
      inProgressTasks,
      completedTasks,
      overdueTasks,
    ] = await Promise.all([
      taskRepository.count({
        where: { userId },
      }),

      taskRepository.count({
        where: { userId, status: "pending" },
      }),

      taskRepository.count({
        where: { userId, status: "in_progress" },
      }),

      taskRepository.count({
        where: { userId, status: "completed" },
      }),

      taskRepository
        .createQueryBuilder("task")
        .where("task.userId = :userId", { userId })
        .andWhere("task.dueDate < CURDATE()")
        .andWhere("task.status != :status", {
          status: "completed",
        })
        .getCount(),
    ]);

    const completionPercentage =
      totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    logger.info("User dashboard statistics retrieved", {
      userId,
    });

    return {
      tasks: {
        total: totalTasks,
        pending: pendingTasks,
        inProgress: inProgressTasks,
        completed: completedTasks,
        overdue: overdueTasks,
      },
      completionPercentage,
    };
  }

  static async getRecentTasks() {
    const tasks = await taskRepository
      .createQueryBuilder("task")
      .leftJoinAndSelect("task.user", "user")
      .orderBy("task.createdAt", "DESC")
      .take(5)
      .getMany();

    return tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      createdAt: task.createdAt,
      user: task.user
        ? {
            id: task.user.id,
            name: task.user.name,
            email: task.user.email,
          }
        : null,
    }));
  }
}