import crypto from "crypto";
import bcrypt from "bcrypt";
import { AppDataSource } from "../config/data-source";
import { User } from "../entities/User";
import { EmailService } from "./emailService";
import { BadRequestError, ConflictError } from "../utils/error";
import { createLogger } from "../utils/logger";

const logger = createLogger("VerificationService");

const userRepository = AppDataSource.getRepository(User);

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  age?: number;
}

export class VerificationService {
  /**
   * Register a new user.
   *
   * The first public registration becomes admin.
   * All subsequent public registrations become users.
   *
   * MySQL GET_LOCK prevents two simultaneous registrations
   * from both receiving the admin role.
   */
  static async register(input: RegisterInput) {
    const { name, email, password, age } = input;

    const queryRunner = AppDataSource.createQueryRunner();

    const lockName = "professional_boilerplate_first_admin";
    let lockAcquired = false;

    try {
      await queryRunner.connect();

      // Acquire a database-level lock before checking administrators.
      const lockResult = await queryRunner.query(
        "SELECT GET_LOCK(?, 10) AS lockAcquired",
        [lockName],
      );

      if (Number(lockResult?.[0]?.lockAcquired) !== 1) {
        throw new BadRequestError(
          "Registration is temporarily busy. Please try again.",
        );
      }

      lockAcquired = true;

      await queryRunner.startTransaction();

      const repository = queryRunner.manager.getRepository(User);

      // Check for an existing email.
      const existing = await repository.findOne({
        where: { email },
      });

      if (existing) {
        throw new ConflictError("Email already registered");
      }

      // Check whether an administrator already exists.
      const adminCount = await repository.count({
        where: { role: "admin" },
      });

      // Only the first public registration becomes admin.
      const assignedRole: "admin" | "user" =
        adminCount === 0 ? "admin" : "user";

      // Hash password.
      const hashedPassword = await bcrypt.hash(password, 10);

      // Generate verification token.
      const verificationToken = crypto.randomBytes(32).toString("hex");

      const verificationTokenExpiry = new Date(
        Date.now() + 24 * 60 * 60 * 1000,
      );

      // Create account.
      const user = repository.create({
        name,
        email,
        password: hashedPassword,
        age,
        role: assignedRole,
        isActive: true,
        isVerified: false,
        verificationToken,
        verificationTokenExpiry,
      });

      await repository.save(user);

      await queryRunner.commitTransaction();

      logger.info("User registered successfully", {
        userId: user.id,
        email: user.email,
        role: assignedRole,
      });

      // Send verification email after the database transaction.
      try {
        await EmailService.sendVerificationEmail(email, verificationToken);

        logger.info("Verification email sent", {
          email,
          userId: user.id,
        });
      } catch (error) {
        logger.error("Failed to send verification email", {
          email,
          error,
        });
      }

      return {
        message:
          "Registration successful. Please check your email to verify your account.",
        userId: user.id,
      };
    } catch (error) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }

      throw error;
    } finally {
      // Release the lock using the same database connection.
      if (lockAcquired) {
        try {
          await queryRunner.query("SELECT RELEASE_LOCK(?)", [lockName]);
        } catch (error) {
          logger.error("Failed to release registration lock", { error });
        }
      }

      await queryRunner.release();
    }
  }

  /**
   * Verify email with token.
   */
  static async verifyEmail(token: string) {
    const user = await userRepository.findOne({
      where: { verificationToken: token },
    });

    if (!user) {
      throw new BadRequestError("Invalid verification token");
    }

    if (user.isVerified) {
      throw new BadRequestError("Email already verified");
    }

    if (
      !user.verificationTokenExpiry ||
      user.verificationTokenExpiry < new Date()
    ) {
      throw new BadRequestError(
        "Verification token has expired. Please request a new one.",
      );
    }

    user.isVerified = true;
    user.verificationToken = null;
    user.verificationTokenExpiry = null;

    await userRepository.save(user);

    logger.info("Email verified successfully", {
      userId: user.id,
      email: user.email,
    });

    return {
      message: "Email verified successfully. You can now log in.",
    };
  }

  /**
   * Resend verification email.
   */
  static async resendVerification(email: string) {
    const user = await userRepository.findOne({
      where: { email },
    });

    if (!user) {
      return {
        message:
          "If an account with that email exists, a verification email has been sent.",
      };
    }

    if (user.isVerified) {
      return {
        message: "Email already verified. You can log in.",
      };
    }

    const verificationToken = crypto.randomBytes(32).toString("hex");

    const verificationTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

    user.verificationToken = verificationToken;
    user.verificationTokenExpiry = verificationTokenExpiry;

    await userRepository.save(user);

    try {
      await EmailService.sendVerificationEmail(email, verificationToken);

      logger.info("Verification email resent", {
        email,
        userId: user.id,
      });
    } catch (error) {
      logger.error("Failed to resend verification email", {
        email,
        error,
      });
    }

    return {
      message:
        "If an account with that email exists, a verification email has been sent.",
    };
  }

  /**
   * Request password reset.
   */
  static async forgotPassword(email: string) {
    const user = await userRepository.findOne({
      where: { email },
    });

    if (!user) {
      logger.warn("Password reset requested for non-existent email", {
        email,
      });

      return {
        message:
          "If an account with that email exists, a reset link has been sent.",
      };
    }

    if (!user.isVerified) {
      logger.warn("Password reset requested for unverified account", {
        email,
      });

      return {
        message:
          "If an account with that email exists, a reset link has been sent.",
      };
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);

    user.resetPasswordToken = resetToken;
    user.resetPasswordExpiry = resetTokenExpiry;

    await userRepository.save(user);

    try {
      await EmailService.sendPasswordResetEmail(email, resetToken);

      logger.info("Password reset email sent", {
        email,
        userId: user.id,
      });
    } catch (error) {
      logger.error("Failed to send password reset email", {
        email,
        error,
      });
    }

    return {
      message:
        "If an account with that email exists, a reset link has been sent.",
    };
  }

  /**
   * Reset password with token.
   */
  static async resetPassword(token: string, newPassword: string) {
    const user = await userRepository.findOne({
      where: { resetPasswordToken: token },
    });

    if (!user) {
      throw new BadRequestError("Invalid reset token");
    }

    if (!user.resetPasswordExpiry || user.resetPasswordExpiry < new Date()) {
      throw new BadRequestError(
        "Reset token has expired. Please request a new one.",
      );
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    user.password = hashedPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpiry = null;

    await userRepository.save(user);

    logger.info("Password reset successfully", {
      userId: user.id,
      email: user.email,
    });

    return {
      message:
        "Password reset successfully. You can now log in with your new password.",
    };
  }
}