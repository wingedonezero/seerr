import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

import { MediaStatus, MediaType } from '@server/constants/media';
import { getRepository } from '@server/datasource';
import Media from '@server/entity/Media';
import MediaMetadata from '@server/entity/MediaMetadata';
import { getSettings } from '@server/lib/settings';
import { checkUser, isAuthenticated } from '@server/middleware/auth';
import { setupTestDb } from '@server/test/db';
import type { Express } from 'express';
import express from 'express';
import session from 'express-session';
import request from 'supertest';
import authRoutes from './auth';
import gridRoutes from './grid';

let app: Express;

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(
    session({
      secret: 'test-secret',
      resave: false,
      saveUninitialized: false,
    })
  );
  app.use(checkUser);
  app.use('/auth', authRoutes);
  app.use('/grid', isAuthenticated(), gridRoutes);
  app.use(
    (
      err: { status?: number; message?: string },
      _req: express.Request,
      res: express.Response,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      _next: express.NextFunction
    ) => {
      res
        .status(err.status ?? 500)
        .json({ status: err.status ?? 500, message: err.message });
    }
  );
  return app;
}

before(async () => {
  app = createApp();
});

setupTestDb();

async function loginAs(email: string, password: string) {
  const settings = getSettings();
  const priorLocalLogin = settings.main.localLogin;
  settings.main.localLogin = true;

  try {
    const agent = request.agent(app);
    const res = await agent.post('/auth/local').send({ email, password });
    assert.strictEqual(res.status, 200);
    return agent;
  } finally {
    settings.main.localLogin = priorLocalLogin;
  }
}

describe('GET /grid', () => {
  it('rejects signed-out callers', async () => {
    const res = await request(app).get('/grid');
    assert.strictEqual(res.status, 403);
  });

  it('joins media with its stored metadata from the local database', async () => {
    await getRepository(Media).save(
      new Media({
        mediaType: MediaType.TV,
        tmdbId: 4242,
        status: MediaStatus.PARTIALLY_AVAILABLE,
        status4k: MediaStatus.UNKNOWN,
      })
    );
    await getRepository(Media).save(
      new Media({
        mediaType: MediaType.MOVIE,
        tmdbId: 4243,
        status: MediaStatus.AVAILABLE,
        status4k: MediaStatus.UNKNOWN,
      })
    );
    await getRepository(MediaMetadata).save(
      new MediaMetadata({
        mediaType: MediaType.TV,
        tmdbId: 4242,
        title: 'Stored Show',
        seasons: JSON.stringify([
          { seasonNumber: 1, episodeCount: 12, airDate: '2024-01-01' },
        ]),
        newSeasons: JSON.stringify([2]),
      })
    );

    const admin = await loginAs('admin@seerr.dev', 'test1234');
    const res = await admin.get('/grid');

    assert.strictEqual(res.status, 200);
    const show = res.body.items.find(
      (i: { tmdbId: number }) => i.tmdbId === 4242
    );
    const movie = res.body.items.find(
      (i: { tmdbId: number }) => i.tmdbId === 4243
    );
    assert.strictEqual(show.metadata.title, 'Stored Show');
    assert.deepStrictEqual(show.metadata.newSeasons, [2]);
    assert.strictEqual(show.metadata.seasons[0].episodeCount, 12);
    assert.strictEqual(movie.metadata, null);
  });
});

describe('POST /grid/ack-new-seasons', () => {
  it('clears the new-season mark', async () => {
    await getRepository(MediaMetadata).save(
      new MediaMetadata({
        mediaType: MediaType.TV,
        tmdbId: 4244,
        seasons: '[]',
        newSeasons: JSON.stringify([3]),
        newSeasonsDetectedAt: new Date(),
      })
    );

    const admin = await loginAs('admin@seerr.dev', 'test1234');
    const res = await admin.post('/grid/ack-new-seasons/tv/4244');
    assert.strictEqual(res.status, 200);

    const row = await getRepository(MediaMetadata).findOneOrFail({
      where: { tmdbId: 4244, mediaType: MediaType.TV },
    });
    assert.strictEqual(row.newSeasons, '[]');
    assert.strictEqual(row.newSeasonsDetectedAt, null);
  });
});
