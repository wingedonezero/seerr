import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

import { getRepository } from '@server/datasource';
import MediaSource from '@server/entity/MediaSource';
import SourceLog from '@server/entity/SourceLog';
import { getSettings } from '@server/lib/settings';
import { checkUser, isAuthenticated } from '@server/middleware/auth';
import { setupTestDb } from '@server/test/db';
import type { Express } from 'express';
import express from 'express';
import session from 'express-session';
import request from 'supertest';
import authRoutes from './auth';
import sourcesRoutes from './sources';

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
  app.use('/sources', isAuthenticated(), sourcesRoutes);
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

describe('sources and logs', () => {
  it('creates a source with a log, lists them per title and exports a zip', async () => {
    const admin = await loginAs('admin@seerr.dev', 'test1234');

    const created = await admin
      .post('/sources/tv/5150')
      .send({ kind: 'disc', name: 'Disc 1', seasonNumber: 2 });
    assert.strictEqual(created.status, 201);

    const log = await admin
      .post(`/sources/source/${created.body.id}/logs`)
      .send({ title: 'MakeMKV', body: 'ripped fine' });
    assert.strictEqual(log.status, 201);

    const listed = await admin.get('/sources/tv/5150');
    assert.strictEqual(listed.body.sources.length, 1);
    assert.strictEqual(listed.body.sources[0].seasonNumber, 2);
    assert.strictEqual(listed.body.sources[0].logs[0].body, 'ripped fine');

    const zip = await admin
      .get('/sources/export/tv/5150')
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    assert.strictEqual(zip.status, 200);
    assert.strictEqual(zip.headers['content-type'], 'application/zip');
    // zip files start with the bytes "PK"
    assert.strictEqual((zip.body as Buffer).subarray(0, 2).toString(), 'PK');
  });

  it('rejects an unknown kind', async () => {
    const admin = await loginAs('admin@seerr.dev', 'test1234');
    const res = await admin.post('/sources/movie/5151').send({ kind: 'tape' });
    assert.strictEqual(res.status, 400);
  });

  it('removes a source together with its logs', async () => {
    const admin = await loginAs('admin@seerr.dev', 'test1234');
    const created = await admin
      .post('/sources/movie/5152')
      .send({ kind: 'remux', name: 'Remux' });
    await admin
      .post(`/sources/source/${created.body.id}/logs`)
      .send({ title: 'notes', body: 'x' });

    const removed = await admin.delete(`/sources/source/${created.body.id}`);
    assert.strictEqual(removed.status, 200);
    assert.strictEqual(await getRepository(MediaSource).count(), 0);
    assert.strictEqual(await getRepository(SourceLog).count(), 0);
  });
});
