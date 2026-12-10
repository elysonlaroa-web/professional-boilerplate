import Joi from "joi";

export const createTaskSchema = Joi.object({
  title: Joi.string().trim().min(2).max(150).required().messages({
    "string.empty": "Task title is required",
    "string.min": "Task title must be at least 2 characters",
    "string.max": "Task title must not exceed 150 characters",
    "any.required": "Task title is required",
  }),

  description: Joi.string().allow("", null).optional(),

  status: Joi.string()
    .valid("pending", "in_progress", "completed")
    .default("pending"),

  priority: Joi.string().valid("low", "medium", "high").default("medium"),

  dueDate: Joi.date().iso().allow(null).optional(),

  userId: Joi.number().integer().positive().optional(),
});

export const updateTaskSchema = Joi.object({
  title: Joi.string().trim().min(2).max(150),
  description: Joi.string().allow("", null),
  status: Joi.string().valid("pending", "in_progress", "completed"),
  priority: Joi.string().valid("low", "medium", "high"),
  dueDate: Joi.date().iso().allow(null),
  userId: Joi.number().integer().positive(),
}).min(1);

export const taskActiveSchema = Joi.object({
  isActive: Joi.boolean().strict().required().messages({
    "boolean.base": "isActive must be true or false",
    "any.required": "isActive is required",
  }),
});

export const taskIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

export const taskQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),

  limit: Joi.number().integer().min(1).max(100).default(10),

  search: Joi.string().max(150).allow("").optional(),

  status: Joi.string().valid("pending", "in_progress", "completed").optional(),

  priority: Joi.string().valid("low", "medium", "high").optional(),

  // Assigned user filter.
  userId: Joi.number().integer().positive().optional(),

  userStatus: Joi.string().valid("active", "disabled").optional(),

  sort: Joi.string()
    .valid("id", "title", "status", "priority", "dueDate", "createdAt")
    .default("createdAt"),

  order: Joi.string().valid("ASC", "DESC").default("DESC"),
});