import "reflect-metadata";
import express from "express";
import compression from "compression";

import { config } from "./config/env";
import { AppDataSource } from "./config/data-source";
import { logger } from "./utils/logger";

import {
  helmetMiddleware,
  corsMiddleware,
  apiLimiter,
  httpsRedirectMiddleware,
} from "./middleware/security";

import { requestLoggingMiddleware } from "./middleware/requestLogger";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

import { userRoutes } from "./routes/userRoutes";
import { healthRoutes } from "./routes/healthRoutes";
import { authRoutes } from "./routes/authRoutes";
import { dashboardRoutes } from "./routes/dashboardRoutes";
import { taskRoutes } from "./routes/taskRoutes";

const app = express();

app.set("trust proxy", 1);

// HTTPS ENFORCEMENT
app.use(httpsRedirectMiddleware);

// SECURITY MIDDLEWARE
app.use(helmetMiddleware);
app.use(corsMiddleware);

app.use(compression());  // Compress all responses

// REQUEST BODY LIMITS
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));

// RATE LIMITING
app.use("/api/", apiLimiter);

// COMPRESSION
app.use(compression());

// REQUEST LOGGING
app.use(requestLoggingMiddleware);

// API ROUTES
app.use("/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/tasks", taskRoutes);

// ERROR HANDLERS
app.use(notFoundHandler);
app.use(errorHandler);


// START SERVER
const startServer = async () => {
  try {
    await AppDataSource.initialize();

    logger.info("Database connected successfully");

    if (config.isProd) {
      await AppDataSource.runMigrations();
      logger.info("Migrations executed");
    }

    const server = app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`);
      logger.info(`Environment: ${config.env}`);
      logger.info(`Healthcheck: http://localhost:${config.port}/health`);
    });

    const gracefulShutdown = async (signal: string) => {
      logger.info(`${signal} received. Starting graceful shutdown...`);

      server.close(async () => {
        try {
          logger.info("HTTP server closed");

          await AppDataSource.destroy();

          logger.info("Database connection closed");
          logger.info("Graceful shutdown complete");

          process.exit(0);
        } catch (error) {
          logger.error("Error during graceful shutdown:", error);
          process.exit(1);
        }
      });

      setTimeout(() => {
        logger.error("Forced shutdown due to timeout");
        process.exit(1);
      }, 10000);
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  } catch (error) {
    logger.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();