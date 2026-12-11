import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddGenderToUsers1797000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable("users");

    if (!table?.findColumnByName("gender")) {
      await queryRunner.addColumn(
        "users",
        new TableColumn({
          name: "gender",
          type: "varchar",
          length: "30",
          isNullable: true,
        }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable("users");

    if (table?.findColumnByName("gender")) {
      await queryRunner.dropColumn("users", "gender");
    }
  }
}