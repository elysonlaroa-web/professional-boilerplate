import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateTasksTable1796570000000 implements MigrationInterface {
  name = "CreateTasksTable1796570000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE tasks (
        id INT NOT NULL AUTO_INCREMENT,
        title VARCHAR(150) NOT NULL,
        description TEXT NULL,
        status ENUM('pending', 'in_progress', 'completed')
          NOT NULL DEFAULT 'pending',
        priority ENUM('low', 'medium', 'high')
          NOT NULL DEFAULT 'medium',
        dueDate DATE NULL,
        userId INT NOT NULL,
        createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          ON UPDATE CURRENT_TIMESTAMP,
        INDEX IDX_tasks_userId (userId),
        INDEX IDX_tasks_status (status),
        INDEX IDX_tasks_priority (priority),
        PRIMARY KEY (id),
        CONSTRAINT FK_tasks_user
          FOREIGN KEY (userId)
          REFERENCES users(id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE tasks`);
  }
}