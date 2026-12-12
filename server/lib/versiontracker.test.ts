import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getRepository } from '@server/datasource';
import MediaVersion from '@server/entity/MediaVersion';
import { parseVersionLabel, recordVersion } from '@server/lib/versiontracker';
import { setupTestDb } from '@server/test/db';

setupTestDb();

describe('parseVersionLabel', () => {
  it('reads the suffix after the canonical title as the label', () => {
    assert.strictEqual(
      parseVersionLabel('Frankenfish - 480p', 'Frankenfish'),
      '480p'
    );
    assert.strictEqual(
      parseVersionLabel('Frankenfish (2004) - 480p', 'Frankenfish', 2004),
      '480p'
    );
  });

  it('leaves titles that naturally contain a dash alone', () => {
    assert.strictEqual(
      parseVersionLabel('Mission - Impossible', 'Mission - Impossible'),
      ''
    );
  });
});

describe('recordVersion', () => {
  it('lets only the main copy drive status once a main copy exists', async () => {
    const base = {
      tmdbId: 8100,
      mediaType: 'movie' as const,
      canonicalTitle: 'Frankenfish',
      year: 2004,
      coverage: [],
    };

    // a labelled version on its own still drives status
    assert.strictEqual(
      await recordVersion({
        ...base,
        jellyfinItemId: 'b',
        entryTitle: 'Frankenfish (2004) - 480p',
      }),
      true
    );
    assert.strictEqual(
      await recordVersion({
        ...base,
        jellyfinItemId: 'a',
        entryTitle: 'Frankenfish (2004)',
      }),
      true
    );
    // with a main copy recorded, the labelled one no longer does
    assert.strictEqual(
      await recordVersion({
        ...base,
        jellyfinItemId: 'b',
        entryTitle: 'Frankenfish (2004) - 480p',
      }),
      false
    );

    const rows = await getRepository(MediaVersion).find({
      where: { tmdbId: 8100 },
      order: { jellyfinItemId: 'ASC' },
    });
    assert.deepStrictEqual(
      rows.map((r) => [r.jellyfinItemId, r.label, r.isMain]),
      [
        ['a', '', true],
        ['b', '480p', false],
      ]
    );
  });
});
