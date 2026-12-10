import { Request, Response, NextFunction } from "express";
import { createLogger } from "../utils/logger";
import { v4 as uuidv4 } from "uuid";

const requestLogger = createLogger("HTTP");

export const requestLoggingMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  // Validate incoming request ID
  const incomingRequestId = req.headers["x-request-id"];

  const requestId =
    typeof incomingRequestId === "string" &&
    /^[a-zA-Z0-9-]{1,64}$/.test(incomingRequestId)
      ? incomingRequestId
      : uuidv4();

  req.headers["x-request-id"] = requestId;

  // Return request ID to client
  res.setHeader("X-Request-ID", requestId);

  const startTime = Date.now();

  requestLogger.info("Incoming request", {
    requestId,
    method: req.method,
    path: req.path,
    ip: req.ip,
  });

  res.on("finish", () => {
    const duration = Date.now() - startTime;

    const logData = {
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
    };

    if (res.statusCode >= 500) {
      requestLogger.error("Request failed", logData);
    } else if (res.statusCode >= 400) {
      requestLogger.warn("Request error", logData);
    } else {
      requestLogger.info("Request completed", logData);
    }
  });

  next();
};