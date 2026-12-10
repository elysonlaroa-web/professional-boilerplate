import { Request, Response, NextFunction } from "express";
import { AppError, ValidationError } from "../utils/error";
import { logger } from "../utils/logger";
import { config } from "../config/env";

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  let statusCode = 500;
  let errorCode = "INTERNAL_ERROR";
  let message = "An unexpected error occurred";
  let isOperational = false;
  let details: unknown = undefined;

  // Application errors
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    errorCode = err.errorCode;
    message = err.message;
    isOperational = err.isOperational;

    if (err instanceof ValidationError) {
      details = err.details;
    }
  }

  // Database errors
  else if (err.name === "QueryFailedError") {
    statusCode = 400;
    errorCode = "DATABASE_ERROR";
    message = "Database operation failed";
  }

  // Invalid JSON errors
  else if (err instanceof SyntaxError && "body" in err) {
    statusCode = 400;
    errorCode = "INVALID_JSON";
    message = "Invalid JSON in request body";
  }

  // Logging
  if (isOperational) {
    logger.warn(`Operational error: ${message}`, {
      errorCode,
      path: req.path,
      method: req.method,
    });
  } else {
    logger.error("Unexpected error:", {
      error: err,
      path: req.path,
      method: req.method,
    });
  }

  // Error response
  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(config.isDev ? { stack: err.stack } : {}),
    },
  });
};

// Handle unknown routes
export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    success: false,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
};