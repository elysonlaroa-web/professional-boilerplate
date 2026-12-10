import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableIndex,
} from "typeorm";

export class AddTaskIsActive1796700000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      "tasks",
      new TableColumn({
        name: "isActive",
        type: "tinyint",
        isNullable: false,
        default: 1,
      }),
    );

    await queryRunner.createIndex(
      "tasks",
      new TableIndex({
        name: "IDX_tasks_isActive",
        columnNames: ["isActive"],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropIndex("tasks", "IDX_tasks_isActive");
    await queryRunner.dropColumn("tasks", "isActive");
  }
}