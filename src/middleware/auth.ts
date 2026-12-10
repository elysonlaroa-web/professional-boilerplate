import { Request, Response, NextFunction } from "express";
import { AuthService } from "../services/authService";
import { UnauthorizedError, ForbiddenError } from "../utils/error";
import { createLogger } from "../utils/logger";

const logger = createLogger("AuthMiddleware");

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: number;
        email: string;
        role: "admin" | "user";
      };
    }
  }
}

/**
 * Authentication middleware
 * Extracts and validates JWT token from Authorization header
 */
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedError("No token provided");
    }

    if (!authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("Invalid token format. Use: Bearer <token>");
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      throw new UnauthorizedError("No token provided");
    }

    const decoded = await AuthService.verifyToken(token);

    req.user = decoded;

    logger.debug("Token validated", {
      userId: decoded.userId,
      role: decoded.role,
    });

    next();
  } catch (error: unknown) {
    if (error instanceof UnauthorizedError) {
      logger.warn("Authentication failed", {
        path: req.path,
        error: error.message,
      });

      next(error);
    } else {
      logger.error("Auth middleware error", { error });
      next(new UnauthorizedError("Authentication failed"));
    }
  }
};

/**
 * Admin authorization middleware
 * Allows only admin accounts to continue.
 */
export const adminMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.user) {
    next(new UnauthorizedError("Authentication required"));
    return;
  }

  if (req.user.role !== "admin") {
    next(new ForbiddenError("Admin access required"));
    return;
  }

  next();
};