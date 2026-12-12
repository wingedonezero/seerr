import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMediaVersionsAndSourceVersionLabel1787246926805 implements MigrationInterface {
    name = 'AddMediaVersionsAndSourceVersionLabel1787246926805'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "media_version" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tmdbId" integer NOT NULL, "mediaType" varchar NOT NULL, "jellyfinItemId" varchar NOT NULL, "title" varchar NOT NULL DEFAULT (''), "label" varchar NOT NULL DEFAULT (''), "isMain" boolean NOT NULL DEFAULT (0), "coverage" text NOT NULL DEFAULT ('[]'), "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "lastSeenAt" datetime, CONSTRAINT "UQ_700c46eac7c468a65d0712c534f" UNIQUE ("tmdbId", "mediaType", "jellyfinItemId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_e90c01ae8c9ea10006576431fa" ON "media_version" ("tmdbId") `);
        await queryRunner.query(`DROP INDEX "IDX_ac679ca6a13627fbbc12d37c06"`);
        await queryRunner.query(`CREATE TABLE "temporary_media_source" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tmdbId" integer NOT NULL, "mediaType" varchar NOT NULL, "seasonNumber" integer, "kind" varchar NOT NULL, "name" varchar NOT NULL DEFAULT (''), "grp" varchar NOT NULL DEFAULT (''), "info" text NOT NULL DEFAULT (''), "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "updatedAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "versionLabel" varchar NOT NULL DEFAULT (''))`);
        await queryRunner.query(`INSERT INTO "temporary_media_source"("id", "tmdbId", "mediaType", "seasonNumber", "kind", "name", "grp", "info", "createdAt", "updatedAt") SELECT "id", "tmdbId", "mediaType", "seasonNumber", "kind", "name", "grp", "info", "createdAt", "updatedAt" FROM "media_source"`);
        await queryRunner.query(`DROP TABLE "media_source"`);
        await queryRunner.query(`ALTER TABLE "temporary_media_source" RENAME TO "media_source"`);
        await queryRunner.query(`CREATE INDEX "IDX_ac679ca6a13627fbbc12d37c06" ON "media_source" ("tmdbId", "mediaType") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_ac679ca6a13627fbbc12d37c06"`);
        await queryRunner.query(`ALTER TABLE "media_source" RENAME TO "temporary_media_source"`);
        await queryRunner.query(`CREATE TABLE "media_source" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tmdbId" integer NOT NULL, "mediaType" varchar NOT NULL, "seasonNumber" integer, "kind" varchar NOT NULL, "name" varchar NOT NULL DEFAULT (''), "grp" varchar NOT NULL DEFAULT (''), "info" text NOT NULL DEFAULT (''), "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "updatedAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP))`);
        await queryRunner.query(`INSERT INTO "media_source"("id", "tmdbId", "mediaType", "seasonNumber", "kind", "name", "grp", "info", "createdAt", "updatedAt") SELECT "id", "tmdbId", "mediaType", "seasonNumber", "kind", "name", "grp", "info", "createdAt", "updatedAt" FROM "temporary_media_source"`);
        await queryRunner.query(`DROP TABLE "temporary_media_source"`);
        await queryRunner.query(`CREATE INDEX "IDX_ac679ca6a13627fbbc12d37c06" ON "media_source" ("tmdbId", "mediaType") `);
        await queryRunner.query(`DROP INDEX "IDX_e90c01ae8c9ea10006576431fa"`);
        await queryRunner.query(`DROP TABLE "media_version"`);
    }

}
