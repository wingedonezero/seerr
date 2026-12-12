import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEpisodeOrderType1787261003943 implements MigrationInterface {
  name = 'AddEpisodeOrderType1787261003943';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "metadata_episode" ADD "orderType" character varying NOT NULL DEFAULT 'aired'`
    );
    await queryRunner.query(
      `ALTER TABLE "metadata_episode" DROP CONSTRAINT "UQ_c35d90b1979c4d2d98c5b83411d"`
    );
    await queryRunner.query(
      `ALTER TABLE "metadata_episode" ADD CONSTRAINT "UQ_8b4e458855817a87a7ecc3fcc0b" UNIQUE ("metadataId", "orderType", "seasonNumber", "episodeNumber")`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "metadata_episode" DROP CONSTRAINT "UQ_8b4e458855817a87a7ecc3fcc0b"`
    );
    await queryRunner.query(
      `ALTER TABLE "metadata_episode" ADD CONSTRAINT "UQ_c35d90b1979c4d2d98c5b83411d" UNIQUE ("metadataId", "seasonNumber", "episodeNumber")`
    );
    await queryRunner.query(
      `ALTER TABLE "metadata_episode" DROP COLUMN "orderType"`
    );
  }
}
