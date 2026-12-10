import { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";

import { config } from "../config/env";

// Helmet security headers
export const helmetMiddleware = helmet();

// CORS configuration
export const corsMiddleware = cors({
  // In production, only allow your frontend domain
  origin: config.isProd
    ? config.frontendUrl
    : ["http://localhost:4200", "http://localhost:3000"],

  credentials: true,

  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
});

// API rate limiting
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.isProd ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Enforce HTTPS in production
export const httpsRedirectMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (!config.isProd) {
    next();
    return;
  }

  if (req.secure) {
    next();
    return;
  }

  const forwardedProto = req.get("x-forwarded-proto");

  if (forwardedProto === "https") {
    next();
    return;
  }

  res.redirect(301, `https://${req.get("host")}${req.originalUrl}`);
};