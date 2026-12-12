import assert from 'node:assert/strict';
import { before, describe, it, mock } from 'node:test';

import {
  MediaRequestStatus,
  MediaStatus,
  MediaType,
} from '@server/constants/media';
import { getRepository } from '@server/datasource';
import Media from '@server/entity/Media';
import MediaFlag from '@server/entity/MediaFlag';
import MediaMetadata from '@server/entity/MediaMetadata';
import { MediaRequest } from '@server/entity/MediaRequest';
import Season from '@server/entity/Season';
import SeasonRequest from '@server/entity/SeasonRequest';
import { User } from '@server/entity/User';
import { getSettings } from '@server/lib/settings';
import { checkUser, isAuthenticated } from '@server/middleware/auth';
import { setupTestDb } from '@server/test/db';
import type { Express } from 'express';
import express from 'express';
import session from 'express-session';
import request from 'supertest';
import authRoutes from './auth';
import gridRoutes from './grid';

// creating a request sends a notification, which would look the title up
// on TMDB; nothing here is about notifications
mock.method(MediaRequest, 'sendNotification', async () => undefined);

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

describe('POST /grid/flag', () => {
  it('toggles a flag and reports it on the grid', async () => {
    await getRepository(Media).save(
      new Media({
        mediaType: MediaType.MOVIE,
        tmdbId: 4250,
        status: MediaStatus.PROCESSING,
        status4k: MediaStatus.UNKNOWN,
      })
    );
    const admin = await loginAs('admin@seerr.dev', 'test1234');

    const on = await admin.post('/grid/flag/movie/4250/tobuy');
    assert.deepStrictEqual(on.body, { flag: 'tobuy', set: true });

    const grid = await admin.get('/grid');
    const item = grid.body.items.find(
      (i: { tmdbId: number }) => i.tmdbId === 4250
    );
    assert.deepStrictEqual(item.flags, ['tobuy']);

    const off = await admin.post('/grid/flag/movie/4250/tobuy');
    assert.deepStrictEqual(off.body, { flag: 'tobuy', set: false });
  });

  it('rejects unknown flags', async () => {
    const admin = await loginAs('admin@seerr.dev', 'test1234');
    const res = await admin.post('/grid/flag/movie/4250/other');
    assert.strictEqual(res.status, 400);
  });

  it('clears downloading, but not tobuy, when the title becomes available', async () => {
    const mediaRepository = getRepository(Media);
    const flagRepository = getRepository(MediaFlag);
    const media = await mediaRepository.save(
      new Media({
        mediaType: MediaType.MOVIE,
        tmdbId: 4251,
        status: MediaStatus.PROCESSING,
        status4k: MediaStatus.UNKNOWN,
      })
    );
    await flagRepository.save([
      new MediaFlag({ tmdbId: 4251, mediaType: 'movie', flag: 'downloading' }),
      new MediaFlag({ tmdbId: 4251, mediaType: 'movie', flag: 'tobuy' }),
    ]);

    media.status = MediaStatus.AVAILABLE;
    await mediaRepository.save(media);

    const left = await flagRepository.find({ where: { tmdbId: 4251 } });
    assert.deepStrictEqual(
      left.map((f) => f.flag),
      ['tobuy']
    );
  });
});

describe('POST /grid/bulk-delete-requests', () => {
  it('deletes the requests and lets the removal cleanup reset statuses', async () => {
    const mediaRepository = getRepository(Media);
    const requestRepository = getRepository(MediaRequest);
    const requestedBy = await getRepository(User).findOneOrFail({
      where: { email: 'demo@seerr.dev' },
    });

    const movie = await mediaRepository.save(
      new Media({
        mediaType: MediaType.MOVIE,
        tmdbId: 4260,
        status: MediaStatus.PENDING,
        status4k: MediaStatus.PENDING,
      })
    );
    const show = await mediaRepository.save(
      new Media({
        mediaType: MediaType.TV,
        tmdbId: 4261,
        status: MediaStatus.PENDING,
        status4k: MediaStatus.UNKNOWN,
        seasons: [new Season({ seasonNumber: 1, status: MediaStatus.PENDING })],
      })
    );
    const created = await requestRepository.save([
      new MediaRequest({
        type: MediaType.MOVIE,
        status: MediaRequestStatus.PENDING,
        media: movie,
        requestedBy,
        is4k: false,
      }),
      new MediaRequest({
        type: MediaType.MOVIE,
        status: MediaRequestStatus.PENDING,
        media: movie,
        requestedBy,
        is4k: true,
      }),
      new MediaRequest({
        type: MediaType.TV,
        status: MediaRequestStatus.PENDING,
        media: show,
        requestedBy,
        is4k: false,
        seasons: [
          new SeasonRequest({
            seasonNumber: 1,
            status: MediaRequestStatus.PENDING,
          }),
        ],
      }),
    ]);
    const requestIds = created.map((r) => r.id);

    const admin = await loginAs('admin@seerr.dev', 'test1234');
    const res = await admin
      .post('/grid/bulk-delete-requests')
      .send({ requestIds });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { deleted: 3 });
    assert.strictEqual(await requestRepository.count(), 0);

    const movieAfter = await mediaRepository.findOneOrFail({
      where: { id: movie.id },
    });
    const showAfter = await mediaRepository.findOneOrFail({
      where: { id: show.id },
      relations: { seasons: true },
    });
    assert.strictEqual(movieAfter.status, MediaStatus.UNKNOWN);
    assert.strictEqual(movieAfter.status4k, MediaStatus.UNKNOWN);
    assert.strictEqual(showAfter.status, MediaStatus.UNKNOWN);
    assert.strictEqual(showAfter.seasons[0].status, MediaStatus.UNKNOWN);
  });

  it('rejects an empty list', async () => {
    const admin = await loginAs('admin@seerr.dev', 'test1234');
    const res = await admin
      .post('/grid/bulk-delete-requests')
      .send({ requestIds: [] });
    assert.strictEqual(res.status, 400);
  });

  it('refuses users who cannot manage requests', async () => {
    const demo = await loginAs('demo@seerr.dev', 'test1234');
    const res = await demo
      .post('/grid/bulk-delete-requests')
      .send({ requestIds: [1] });
    assert.strictEqual(res.status, 403);
  });
});
