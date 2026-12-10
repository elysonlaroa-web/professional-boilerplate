import { AppDataSource } from "../config/data-source";
import { User } from "../entities/User";
import bcrypt from "bcrypt";
import { createLogger } from "../utils/logger";

const logger = createLogger("Seeder");

export const seedUsers = async (): Promise<void> => {
  const userRepository = AppDataSource.getRepository(User);

  const users = [
    {
      name: "Admin User",
      email: "admin@example.com",
      password: "Admin123!",
      isActive: true,
      isVerified: true,
      role: "user" as const,
    },
    {
      name: "Test User",
      email: "test@example.com",
      password: "Test123!",
      isActive: true,
      isVerified: true,
      role: "user" as const,
    },
  ];

  for (const userData of users) {
    const existing = await userRepository.findOne({
      where: { email: userData.email },
    });

    if (!existing) {
      const hashedPassword = await bcrypt.hash(userData.password, 10);

      const user = userRepository.create({
        ...userData,
        password: hashedPassword,
      });

      await userRepository.save(user);

      logger.info(`Seeded user: ${userData.email}`);
    } else {
      // Keep seeded accounts as regular users.
      existing.role = "user";
      existing.isVerified = true;

      await userRepository.save(existing);

      logger.info(`Updated seeded user: ${userData.email}`);
    }
  }

  logger.info("User seeding completed successfully");
};