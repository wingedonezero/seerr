import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMediaMetadataTable1787235643102 implements MigrationInterface {
    name = 'AddMediaMetadataTable1787235643102'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "media_metadata" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "tmdbId" integer NOT NULL, "mediaType" varchar NOT NULL, "tvdbId" integer, "imdbId" varchar, "title" varchar NOT NULL DEFAULT (''), "originalTitle" varchar NOT NULL DEFAULT (''), "year" integer, "posterPath" varchar NOT NULL DEFAULT (''), "overview" text NOT NULL DEFAULT (''), "seriesStatus" varchar NOT NULL DEFAULT (''), "lastAirDate" varchar, "releaseDate" varchar, "seasons" text NOT NULL DEFAULT ('[]'), "newSeasons" text NOT NULL DEFAULT ('[]'), "newSeasonsDetectedAt" datetime, "lastRefreshedAt" datetime, "createdAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "updatedAt" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), CONSTRAINT "UQ_9e93fbbb652672c43217d3b3101" UNIQUE ("tmdbId", "mediaType"))`);
        await queryRunner.query(`CREATE INDEX "IDX_0f0d7a2bd45b0cc4f4f5a5b6a7" ON "media_metadata" ("tmdbId") `);
        await queryRunner.query(`CREATE INDEX "IDX_a08808c619b9fd9ff446e73f82" ON "media_metadata" ("tvdbId") `);
        await queryRunner.query(`CREATE INDEX "IDX_3eadc8455a53911ad7a290a570" ON "media_metadata" ("lastRefreshedAt") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "IDX_3eadc8455a53911ad7a290a570"`);
        await queryRunner.query(`DROP INDEX "IDX_a08808c619b9fd9ff446e73f82"`);
        await queryRunner.query(`DROP INDEX "IDX_0f0d7a2bd45b0cc4f4f5a5b6a7"`);
        await queryRunner.query(`DROP TABLE "media_metadata"`);
    }

}
