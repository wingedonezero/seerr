import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MediaType } from '@server/constants/media';
import { getRepository } from '@server/datasource';
import MediaMetadata from '@server/entity/MediaMetadata';
import MetadataEpisode from '@server/entity/MetadataEpisode';
import { assessOrder } from '@server/lib/orderdetection';
import { setupTestDb } from '@server/test/db';

setupTestDb();

// A show whose two aired episodes are released the other way round on disc.
async function seedShow(tmdbId: number, orderOverride = '') {
  const metadata = await getRepository(MediaMetadata).save(
    new MediaMetadata({
      mediaType: MediaType.TV,
      tmdbId,
      title: 'Order Show',
      seasons: '[]',
      newSeasons: '[]',
      orderOverride,
    })
  );
  await getRepository(MetadataEpisode).save([
    new MetadataEpisode({
      metadata,
      orderType: 'aired',
      seasonNumber: 1,
      episodeNumber: 1,
      dvdSeasonNumber: 1,
      dvdEpisodeNumber: 2,
      title: 'The Pilot',
    }),
    new MetadataEpisode({
      metadata,
      orderType: 'aired',
      seasonNumber: 1,
      episodeNumber: 2,
      dvdSeasonNumber: 1,
      dvdEpisodeNumber: 1,
      title: 'The Second One',
    }),
  ]);
}

describe('assessOrder', () => {
  it('returns null for a title with no stored metadata', async () => {
    assert.strictEqual(await assessOrder('tv', 999999, []), null);
  });

  it('keeps aired order when the library matches aired numbering', async () => {
    await seedShow(7001);
    const result = await assessOrder('tv', 7001, [
      { seasonNumber: 1, episodeNumber: 1, name: 'The Pilot' },
      { seasonNumber: 1, episodeNumber: 2, name: 'The Second One' },
    ]);
    assert.strictEqual(result?.effective, 'aired');
  });

  it('detects DVD order from titles sitting on the DVD numbers', async () => {
    await seedShow(7002);
    const result = await assessOrder('tv', 7002, [
      { seasonNumber: 1, episodeNumber: 1, name: 'The Second One' },
      { seasonNumber: 1, episodeNumber: 2, name: 'The Pilot' },
    ]);
    assert.strictEqual(result?.detected, 'dvd');
    assert.strictEqual(result?.effective, 'dvd');
    assert.deepStrictEqual(result?.toAired.get('1:1'), [[1, 2]]);
    assert.deepStrictEqual(
      [...(result?.expectedNumbersBySeason.get(1) ?? [])].sort(),
      [1, 2]
    );

    const row = await getRepository(MediaMetadata).findOneOrFail({
      where: { tmdbId: 7002, mediaType: MediaType.TV },
    });
    assert.strictEqual(row.detectedOrder, 'dvd');
  });

  it('lets a manual override win over detection', async () => {
    await seedShow(7003, 'aired');
    const result = await assessOrder('tv', 7003, [
      { seasonNumber: 1, episodeNumber: 1, name: 'The Second One' },
      { seasonNumber: 1, episodeNumber: 2, name: 'The Pilot' },
    ]);
    assert.strictEqual(result?.detected, 'dvd');
    assert.strictEqual(result?.effective, 'aired');
  });
});
