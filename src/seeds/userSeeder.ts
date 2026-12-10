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
      role: "admin" as const,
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

      const newUser = userRepository.create({
        name: userData.name,
        email: userData.email,
        password: hashedPassword,
        isActive: userData.isActive,
        isVerified: userData.isVerified,
        role: userData.role,
      });

      await userRepository.save(newUser);

      logger.info(`Seeded user: ${userData.email}`);
    } else {
      existing.role = userData.role;
      existing.isVerified = true;

      await userRepository.save(existing);

      logger.info(`Updated seeded user: ${userData.email}`);
    }
  }

  logger.info("User seeding completed successfully");
};