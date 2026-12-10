import { AppDataSource } from "../config/data-source";
import { Task } from "../entities/Task";
import { User } from "../entities/User";
import { NotFoundError, BadRequestError } from "../utils/error";
import { createLogger } from "../utils/logger";

const logger = createLogger("TaskService");

const taskRepository = AppDataSource.getRepository(Task);
const userRepository = AppDataSource.getRepository(User);

type TaskStatus = "pending" | "in_progress" | "completed";
type TaskPriority = "low" | "medium" | "high";

interface FindTasksOptions {
  page: number;
  limit: number;
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  userId?: number;
  userStatus?: "active" | "disabled";
  sort: "id" | "title" | "status" | "priority" | "dueDate" | "createdAt";
  order: "ASC" | "DESC";
}

interface CreateTaskInput {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  userId?: number;
}

interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  userId?: number;
}

export class TaskService {
  static async findAll(
    options: FindTasksOptions,
    currentUserId: number,
    isAdmin: boolean,
  ): Promise<[Task[], number]> {
    const {
      page,
      limit,
      search,
      status,
      priority,
      userId,
      userStatus,
      sort,
      order,
    } = options;

    const query = taskRepository
      .createQueryBuilder("task")
      .leftJoinAndSelect("task.user", "user");

    // Regular users can only see their own tasks.
    if (!isAdmin) {
      query.andWhere("task.userId = :currentUserId", {
        currentUserId,
      });
    }

    // Filter by the selected assigned user.
    if (isAdmin && userId !== undefined) {
      query.andWhere("task.userId = :assignedUserId", {
        assignedUserId: userId,
      });
    }

    // Search by task title.
    if (search?.trim()) {
      query.andWhere("task.title LIKE :search", {
        search: `%${search.trim()}%`,
      });
    }

    // Filter by task status.
    if (status) {
      query.andWhere("task.status = :status", { status });
    }

    // Filter by task priority.
    if (priority) {
      query.andWhere("task.priority = :priority", { priority });
    }

    // Filter by assigned user's account state.
    if (isAdmin && userStatus === "active") {
      query.andWhere("user.isActive = :accountActive", {
        accountActive: true,
      });
    }

    if (isAdmin && userStatus === "disabled") {
      query.andWhere("user.isActive = :accountActive", {
        accountActive: false,
      });
    }

    // Apply sorting and pagination after all filters.
    query
      .orderBy(`task.${sort}`, order)
      .skip((page - 1) * limit)
      .take(limit);

    return query.getManyAndCount();
  }

  static async findById(
    id: number,
    currentUserId: number,
    isAdmin: boolean,
  ): Promise<Task> {
    const query = taskRepository
      .createQueryBuilder("task")
      .leftJoinAndSelect("task.user", "user")
      .where("task.id = :id", { id });

    if (!isAdmin) {
      query.andWhere("task.userId = :currentUserId", {
        currentUserId,
      });
    }

    const task = await query.getOne();

    if (!task) {
      throw new NotFoundError("Task not found");
    }

    return task;
  }

  static async create(
    data: CreateTaskInput,
    currentUserId: number,
    isAdmin: boolean,
  ): Promise<Task> {
    const ownerId =
      isAdmin && data.userId !== undefined ? data.userId : currentUserId;

    const owner = await userRepository.findOne({
      where: { id: ownerId },
    });

    if (!owner) {
      throw new NotFoundError("Task owner not found");
    }

    if (!owner.isActive) {
      throw new BadRequestError("Cannot assign a task to an inactive user");
    }

    const task = taskRepository.create({
      ...data,
      userId: ownerId,
      isActive: true,
    });

    const savedTask = await taskRepository.save(task);

    logger.info("Task created", {
      taskId: savedTask.id,
      userId: ownerId,
    });

    return this.findById(savedTask.id, currentUserId, isAdmin);
  }

  static async update(
    id: number,
    data: UpdateTaskInput,
    currentUserId: number,
    isAdmin: boolean,
  ): Promise<Task> {
    const task = await taskRepository.findOne({
      where: { id },
    });

    if (!task) {
      throw new NotFoundError("Task not found");
    }

    if (!isAdmin && task.userId !== currentUserId) {
      throw new NotFoundError("Task not found");
    }

    if (!task.isActive) {
      throw new BadRequestError(
        "Disabled tasks cannot be edited. Enable the task first.",
      );
    }

    const { userId } = data;
    const taskData: Partial<Task> = {};

    if (data.title !== undefined) taskData.title = data.title;

    if (data.description !== undefined) {
      taskData.description = data.description;
    }

    if (data.status !== undefined) taskData.status = data.status;
    if (data.priority !== undefined) taskData.priority = data.priority;
    if (data.dueDate !== undefined) taskData.dueDate = data.dueDate;

    if (!isAdmin && userId !== undefined) {
      throw new BadRequestError("Only administrators can reassign tasks");
    }

    if (isAdmin && userId !== undefined && userId !== task.userId) {
      const owner = await userRepository.findOne({
        where: { id: userId },
      });

      if (!owner) {
        throw new NotFoundError("Task owner not found");
      }

      if (!owner.isActive) {
        throw new BadRequestError("Cannot assign a task to an inactive user");
      }

      task.userId = userId;
    }

    Object.assign(task, taskData);

    await taskRepository.save(task);

    logger.info("Task updated", {
      taskId: id,
      userId: currentUserId,
      assignedUserId: task.userId,
    });

    return this.findById(id, currentUserId, isAdmin);
  }

  // ENABLE OR DISABLE TASK
  static async setActive(
    id: number,
    isActive: boolean,
    currentUserId: number,
    isAdmin: boolean,
  ): Promise<Task> {
    const task = await taskRepository.findOne({
      where: { id },
    });

    if (!task) {
      throw new NotFoundError("Task not found");
    }

    if (!isAdmin && task.userId !== currentUserId) {
      throw new NotFoundError("Task not found");
    }

    task.isActive = isActive;

    await taskRepository.save(task);

    logger.info("Task activation changed", {
      taskId: id,
      isActive,
      userId: currentUserId,
    });

    return this.findById(id, currentUserId, isAdmin);
  }
}