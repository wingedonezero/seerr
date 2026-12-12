import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMediaFlagTable1787241632435 implements MigrationInterface {
    name = 'AddMediaFlagTable1787241632435'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "media_flag" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tmdbId" integer NOT NULL, "mediaType" varchar NOT NULL, "flag" varchar NOT NULL, "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), CONSTRAINT "UQ_42f324cc3115c2fbfe0248aca4f" UNIQUE ("tmdbId", "mediaType", "flag"))`);
        await queryRunner.query(`CREATE INDEX "IDX_5141fbd797d9d4f48629ac891f" ON "media_flag" ("tmdbId") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_5141fbd797d9d4f48629ac891f"`);
        await queryRunner.query(`DROP TABLE "media_flag"`);
    }

}
