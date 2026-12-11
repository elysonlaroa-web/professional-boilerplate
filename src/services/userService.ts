import { AppDataSource } from "../config/data-source";
import { User } from "../entities/User";
import { NotFoundError, ConflictError, BadRequestError } from "../utils/error";
import bcrypt from "bcrypt";
import { createLogger } from "../utils/logger";

const logger = createLogger("UserService");
const userRepository = AppDataSource.getRepository(User);

interface FindAllOptions {
  page: number;
  limit: number;
  sort:
    | "id"
    | "name"
    | "email"
    | "role"
    | "isActive"
    | "age"
    | "gender"
    | "createdAt"
    | "updatedAt";
  order: "ASC" | "DESC";
  search?: string;
  role?: "admin" | "user";
  status?: "active" | "inactive";
}

type SafeUser = Omit<User, "password">;

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  isVerified: true,
  age: true,
  gender: true,
  createdAt: true,
  updatedAt: true,
};

export class UserService {
  // GET ALL USERS
  static async findAll(options: FindAllOptions): Promise<[User[], number]> {
    const { page, limit, sort, order, search, role, status } = options;

    const query = userRepository
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.name",
        "user.email",
        "user.role",
        "user.isActive",
        "user.isVerified",
        "user.age",
        "user.gender",
        "user.createdAt",
        "user.updatedAt",
      ]);

    // SEARCH BY NAME OR EMAIL
    if (search?.trim()) {
      query.andWhere("(user.name LIKE :search OR user.email LIKE :search)", {
        search: `%${search.trim()}%`,
      });
    }

    // FILTER BY ROLE
    if (role) {
      query.andWhere("user.role = :role", { role });
    }

    // FILTER BY ACCOUNT STATUS
    if (status) {
      query.andWhere("user.isActive = :isActive", {
        isActive: status === "active",
      });
    }

    // SORTING AND PAGINATION
    query
      .orderBy(`user.${sort}`, order)
      .skip((page - 1) * limit)
      .take(limit);

    return query.getManyAndCount();
  }

  // GET USER BY ID
  static async findById(id: number): Promise<User> {
    const user = await userRepository.findOne({
      where: { id },
      select: userSelect,
    });

    if (!user) {
      throw new NotFoundError(`User with ID ${id} not found`);
    }

    return user;
  }

  // CREATE USER
  static async create(data: {
    name: string;
    email: string;
    password: string;
    age?: number;
    gender?: string | null;
    role?: "admin" | "user";
  }): Promise<SafeUser> {
    const existing = await userRepository.findOne({
      where: { email: data.email },
    });

    if (existing) {
      throw new ConflictError("A user with this email already exists");
    }

    // HASH PASSWORD
    const hashedPassword = await bcrypt.hash(data.password, 10);

    // CREATE ADMIN-MANAGED ACCOUNT
    const user = userRepository.create({
      name: data.name,
      email: data.email,
      password: hashedPassword,
      age: data.age ?? null,
      gender: data.gender ?? null,
      role: data.role ?? "user",

      // ADMIN-CREATED ACCOUNTS ARE VERIFIED AND ACTIVE
      isVerified: true,
      isActive: true,
    });

    const savedUser = await userRepository.save(user);

    logger.info("User created successfully", {
      userId: savedUser.id,
      role: savedUser.role,
      gender: savedUser.gender,
      isVerified: savedUser.isVerified,
      isActive: savedUser.isActive,
    });

    return this.findById(savedUser.id);
  }

  // UPDATE USER
  static async update(
    id: number,
    data: Partial<
      Pick<
        User,
        "name" | "email" | "password" | "isActive" | "age" | "gender" | "role"
      >
    >,
    currentUserId?: number,
  ): Promise<SafeUser> {
    const user = await userRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundError(`User with ID ${id} not found`);
    }

    // PREVENT ADMIN FROM DISABLING OR DEMOTING THEMSELVES
    if (currentUserId === id) {
      if (data.isActive === false) {
        throw new BadRequestError("You cannot deactivate your own account");
      }

      if (data.role === "user") {
        throw new BadRequestError("You cannot remove your own admin role");
      }
    }

    // CHECK DUPLICATE EMAIL
    if (data.email && data.email !== user.email) {
      const existing = await userRepository.findOne({
        where: { email: data.email },
      });

      if (existing) {
        throw new ConflictError("A user with this email already exists");
      }
    }

    const updateData = { ...data };

    // HASH NEW PASSWORD IF PROVIDED
    if (updateData.password) {
      updateData.password = await bcrypt.hash(updateData.password, 10);
    }

    Object.assign(user, updateData);

    await userRepository.save(user);

    logger.info("User updated successfully", {
      userId: id,
      role: user.role,
      gender: user.gender,
      isActive: user.isActive,
    });

    return this.findById(id);
  }

  // DELETE USER
  static async delete(id: number, currentUserId?: number): Promise<void> {
    const user = await userRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundError(`User with ID ${id} not found`);
    }

    if (currentUserId === id) {
      throw new BadRequestError("You cannot delete your own account");
    }

    await userRepository.remove(user);

    logger.info("User deleted successfully", {
      userId: id,
    });
  }
}