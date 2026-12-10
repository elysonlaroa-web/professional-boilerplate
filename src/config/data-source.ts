import { DataSource } from "typeorm";
import path from "path";

import { config } from "./env";
import { User } from "../entities/User";
import { Task } from "../entities/Task";

export const AppDataSource = new DataSource({
  type: "mysql",

  // Database connection
  host: config.db.host,
  port: config.db.port,
  username: config.db.username,
  password: config.db.password,
  database: config.db.database,

  // SSL for cloud databases
  ssl: config.db.ssl ? { rejectUnauthorized: false } : undefined,

  // Entities
  entities: [User, Task],

  // Never automatically synchronize the database schema
  synchronize: false,

  // Migration configuration
  migrations: [path.join(__dirname, "../migrations/*.{ts,js}")],

  // Logging configuration
  logging: config.isDev ? ["error", "warn", "info"] : ["error"],

  // Database connection pool
  extra: {
    connectionLimit: config.isProd ? 20 : 5,
  },
});