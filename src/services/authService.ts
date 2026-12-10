import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { AppDataSource } from "../config/data-source";
import { User } from "../entities/User";
import { UnauthorizedError } from "../utils/error";
import { config } from "../config/env";
import { createLogger } from "../utils/logger";

const logger = createLogger("AuthService");
const userRepository = AppDataSource.getRepository(User);

interface LoginInput {
  email: string;
  password: string;
}

interface TokenPayload {
  userId: number;
  email: string;
  role: "admin" | "user";
}

interface AuthResponse {
  token: string;
  user: {
    id: number;
    email: string;
    name: string;
    role: "admin" | "user";
    age: number | null;
    isActive: boolean;
    createdAt: Date;
  };
}

export class AuthService {
  /**
   * Login user and generate JWT token
   */
  static async login(input: LoginInput): Promise<AuthResponse> {
    const { email, password } = input;

    const user = await userRepository.findOne({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
        isActive: true,
        isVerified: true,
        role: true,
        age: true,
        createdAt: true,
      },
    });

    if (!user) {
      logger.warn("Login attempt with non-existent email", { email });
      throw new UnauthorizedError("Invalid email or password");
    }

    if (!user.isVerified) {
      logger.warn("Login attempt for unverified account", { email });

      throw new UnauthorizedError(
        "Please verify your email address before logging in. Check your inbox for the verification link.",
      );
    }

    if (!user.isActive) {
      logger.warn("Login attempt for inactive account", { email });
      throw new UnauthorizedError("Account is deactivated");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      logger.warn("Login attempt with wrong password", { email });
      throw new UnauthorizedError("Invalid email or password");
    }

    const tokenPayload: TokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(tokenPayload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });

    logger.info("User logged in successfully", {
      userId: user.id,
      email,
      role: user.role,
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        age: user.age,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    };
  }

  /**
   * Verify JWT token and return decoded payload
   */
  static async verifyToken(token: string): Promise<TokenPayload> {
    try {
      const decoded = jwt.verify(token, config.jwt.secret);

      if (
        typeof decoded !== "object" ||
        decoded === null ||
        typeof decoded.userId !== "number" ||
        typeof decoded.email !== "string" ||
        (decoded.role !== "admin" && decoded.role !== "user")
      ) {
        throw new UnauthorizedError("Invalid token payload");
      }

      return {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
      };
    } catch (error: unknown) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }

      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError("Token has expired");
      }

      if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError("Invalid token");
      }

      throw new UnauthorizedError("Authentication failed");
    }
  }

  /**
   * Get user from token
   */
  static async getUserFromToken(token: string): Promise<User> {
    const decoded = await this.verifyToken(token);

    const user = await userRepository.findOne({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        isActive: true,
        isVerified: true,
        role: true,
        age: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError("User not found");
    }

    if (!user.isActive) {
      throw new UnauthorizedError("Account is deactivated");
    }

    return user;
  }
}