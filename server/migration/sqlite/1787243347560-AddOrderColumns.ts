import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrderColumns1787243347560 implements MigrationInterface {
    name = 'AddOrderColumns1787243347560'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_0f0d7a2bd45b0cc4f4f5a5b6a7"`);
        await queryRunner.query(`DROP INDEX "IDX_a08808c619b9fd9ff446e73f82"`);
        await queryRunner.query(`DROP INDEX "IDX_3eadc8455a53911ad7a290a570"`);
        await queryRunner.query(`CREATE TABLE "temporary_media_metadata" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tmdbId" integer NOT NULL, "mediaType" varchar NOT NULL, "tvdbId" integer, "imdbId" varchar, "title" varchar NOT NULL DEFAULT (''), "originalTitle" varchar NOT NULL DEFAULT (''), "year" integer, "posterPath" varchar NOT NULL DEFAULT (''), "overview" text NOT NULL DEFAULT (''), "seriesStatus" varchar NOT NULL DEFAULT (''), "lastAirDate" varchar, "releaseDate" varchar, "seasons" text NOT NULL DEFAULT ('[]'), "newSeasons" text NOT NULL DEFAULT ('[]'), "newSeasonsDetectedAt" datetime, "lastRefreshedAt" datetime, "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "updatedAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "genres" text NOT NULL DEFAULT ('[]'), "runtime" integer, "certification" varchar NOT NULL DEFAULT (''), "backdropPath" varchar NOT NULL DEFAULT (''), "network" varchar NOT NULL DEFAULT (''), "detectedOrder" varchar NOT NULL DEFAULT (''), "orderOverride" varchar NOT NULL DEFAULT (''), CONSTRAINT "UQ_9e93fbbb652672c43217d3b3101" UNIQUE ("tmdbId", "mediaType"))`);
        await queryRunner.query(`INSERT INTO "temporary_media_metadata"("id", "tmdbId", "mediaType", "tvdbId", "imdbId", "title", "originalTitle", "year", "posterPath", "overview", "seriesStatus", "lastAirDate", "releaseDate", "seasons", "newSeasons", "newSeasonsDetectedAt", "lastRefreshedAt", "createdAt", "updatedAt", "genres", "runtime", "certification", "backdropPath", "network") SELECT "id", "tmdbId", "mediaType", "tvdbId", "imdbId", "title", "originalTitle", "year", "posterPath", "overview", "seriesStatus", "lastAirDate", "releaseDate", "seasons", "newSeasons", "newSeasonsDetectedAt", "lastRefreshedAt", "createdAt", "updatedAt", "genres", "runtime", "certification", "backdropPath", "network" FROM "media_metadata"`);
        await queryRunner.query(`DROP TABLE "media_metadata"`);
        await queryRunner.query(`ALTER TABLE "temporary_media_metadata" RENAME TO "media_metadata"`);
        await queryRunner.query(`CREATE INDEX "IDX_0f0d7a2bd45b0cc4f4f5a5b6a7" ON "media_metadata" ("tmdbId") `);
        await queryRunner.query(`CREATE INDEX "IDX_a08808c619b9fd9ff446e73f82" ON "media_metadata" ("tvdbId") `);
        await queryRunner.query(`CREATE INDEX "IDX_3eadc8455a53911ad7a290a570" ON "media_metadata" ("lastRefreshedAt") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_3eadc8455a53911ad7a290a570"`);
        await queryRunner.query(`DROP INDEX "IDX_a08808c619b9fd9ff446e73f82"`);
        await queryRunner.query(`DROP INDEX "IDX_0f0d7a2bd45b0cc4f4f5a5b6a7"`);
        await queryRunner.query(`ALTER TABLE "media_metadata" RENAME TO "temporary_media_metadata"`);
        await queryRunner.query(`CREATE TABLE "media_metadata" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tmdbId" integer NOT NULL, "mediaType" varchar NOT NULL, "tvdbId" integer, "imdbId" varchar, "title" varchar NOT NULL DEFAULT (''), "originalTitle" varchar NOT NULL DEFAULT (''), "year" integer, "posterPath" varchar NOT NULL DEFAULT (''), "overview" text NOT NULL DEFAULT (''), "seriesStatus" varchar NOT NULL DEFAULT (''), "lastAirDate" varchar, "releaseDate" varchar, "seasons" text NOT NULL DEFAULT ('[]'), "newSeasons" text NOT NULL DEFAULT ('[]'), "newSeasonsDetectedAt" datetime, "lastRefreshedAt" datetime, "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "updatedAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "genres" text NOT NULL DEFAULT ('[]'), "runtime" integer, "certification" varchar NOT NULL DEFAULT (''), "backdropPath" varchar NOT NULL DEFAULT (''), "network" varchar NOT NULL DEFAULT (''), CONSTRAINT "UQ_9e93fbbb652672c43217d3b3101" UNIQUE ("tmdbId", "mediaType"))`);
        await queryRunner.query(`INSERT INTO "media_metadata"("id", "tmdbId", "mediaType", "tvdbId", "imdbId", "title", "originalTitle", "year", "posterPath", "overview", "seriesStatus", "lastAirDate", "releaseDate", "seasons", "newSeasons", "newSeasonsDetectedAt", "lastRefreshedAt", "createdAt", "updatedAt", "genres", "runtime", "certification", "backdropPath", "network") SELECT "id", "tmdbId", "mediaType", "tvdbId", "imdbId", "title", "originalTitle", "year", "posterPath", "overview", "seriesStatus", "lastAirDate", "releaseDate", "seasons", "newSeasons", "newSeasonsDetectedAt", "lastRefreshedAt", "createdAt", "updatedAt", "genres", "runtime", "certification", "backdropPath", "network" FROM "temporary_media_metadata"`);
        await queryRunner.query(`DROP TABLE "temporary_media_metadata"`);
        await queryRunner.query(`CREATE INDEX "IDX_3eadc8455a53911ad7a290a570" ON "media_metadata" ("lastRefreshedAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_a08808c619b9fd9ff446e73f82" ON "media_metadata" ("tvdbId") `);
        await queryRunner.query(`CREATE INDEX "IDX_0f0d7a2bd45b0cc4f4f5a5b6a7" ON "media_metadata" ("tmdbId") `);
    }

}
