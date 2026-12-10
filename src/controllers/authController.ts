import { Request, Response } from "express";
import { AuthService } from "../services/authService";
import { UnauthorizedError } from "../utils/error";
import { sendSuccess } from "../utils/response";
import { createLogger } from "../utils/logger";

const logger = createLogger("AuthController");

export class AuthController {
  /**
   * POST /api/auth/login
   */
  static async login(req: Request, res: Response) {
    const { email, password } = req.body;

    const authResponse = await AuthService.login({ email, password });

    logger.info("Login successful", {
      userId: authResponse.user.id,
      role: authResponse.user.role,
    });

    sendSuccess(res, authResponse, "Login successful");
  }

  /**
   * GET /api/auth/me - Get current user from token
   */
  static async getMe(req: Request, res: Response) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new UnauthorizedError("No token provided");
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      throw new UnauthorizedError("No token provided");
    }

    const user = await AuthService.getUserFromToken(token);

    sendSuccess(
      res,
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
      },
      "User retrieved successfully",
    );
  }
}