# Fork manifest

This is wingedonezero's personal fork of [seerr-team/seerr](https://github.com/seerr-team/seerr),
run as a single-user instance on Tower. It diverges deliberately: features land here
that upstream would not take (disc/source library, request-tab redesign, DVD-order
support), and upstream is only merged selectively.

- **Forked from**: upstream `main` at `18a90b4ed962cc56abc9087e305da5c18a3c7275` (v3.5.2, 2026-11-12)
- **Previous base**: v3.4.1. The fork as it stood on that base is kept on the branch
  `custom-v3.4.1`. Features are being re-applied onto v3.5.2 one at a time; the plan and
  the status of each is in `docs/_fork/reapply-review.md`.
- **Upstream remote**: none kept configured — Git GUIs auto-fetch remotes and drag in
  upstream's ~155 tags and branch spam. To sync, add it temporarily in a terminal:
  `git remote add upstream https://github.com/seerr-team/seerr.git`,
  `git fetch upstream --no-tags main`, review/cherry-pick, then `git remote remove upstream`.
- **Image**: `ghcr.io/wingedonezero/seerr:latest`, built by `.github/workflows/build.yml`
  on every push to `main` (amd64 only). The workflow is not on this base yet: it is held
  back until the re-applied features are ready, so that a half-ported `main` does not
  replace the running image.

## Working agreements

- Keep our changes in clearly-owned files/namespaces where possible so upstream
  cherry-picks touch us minimally.
- Every divergence gets a row in the log below.
- To review upstream movement: `git fetch upstream && git log main..upstream/main --oneline`.
  Cherry-pick individual fixes rather than wholesale merges once the UI diverges.
- Upstream work branches can be fetched one-off into `refs/remotes/tmp/<name>`;
  never push `tmp/*` refs.
- New database tables must be added to the `entities` list in `server/datasource.ts`
  (upstream registers entities explicitly since v3.5.0).
- Generated SQLite migrations must not rebuild `user_push_subscription`; upstream dropped
  its `auth` unique constraint by hand and the generator keeps trying to put it back.

## Divergence log

| Date | Change | Files/areas | Why |
|------|--------|-------------|-----|
| 2026-12-12 | Rebased the fork onto v3.5.2; removed upstream's 19 workflows and their lock file | `.github/workflows/` | Personal fork: no releases, docs, helm, cypress infra |
| 2026-12-12 | Added this manifest and the re-apply review | `FORK.md`, `docs/_fork/` | Track what we changed and why |
| 2026-12-12 | Ignore the runtime cache dir created by local test runs | `.gitignore` | Keeps test output out of git |
| 2026-12-12 | Merged upstream's unreleased per-episode availability branch (`feat-episode-availability-media-scanners` at `b90f2009`); 3 conflicts resolved keeping both sides | scanners, `Episode` entity, `AddEpisodeTable` migrations, TV details UI | Replaces the older copy of the same branch the fork carried; expect to re-sync when upstream merges it |
| 2026-12-12 | Stubbed the TVDB client in the Sonarr scanner test | `server/lib/scanners/sonarr/sonarr.test.ts` | Upstream's branch test logged in to TVDB over the network, which v3.5.2's test guard rejects |
| 2026-12-12 | Local metadata store (`media_metadata`, `metadata_episode`), nightly Metadata Refresh job, `/grid` API, poster-grid Requests page and Library page | `server/entity/MediaMetadata.ts`, `server/entity/MetadataEpisode.ts`, `server/lib/metadatarefresh.ts`, `server/routes/grid.ts`, `src/components/MediaGridPage/`, `src/pages/library/`, `src/pages/requests/`, sidebar, jobs settings, `seerr-api.yml` | Browse the whole library from the local database and spot new seasons; re-applied from `custom-v3.4.1` (54588dfc, bd45c739, 928b7333, e9631b4d) with entities registered and the SQLite migrations reduced to their own tables |
| 2026-12-12 | Backups: daily zip of a SQLite snapshot plus `settings.json` in `<config>/backups` (newest 14 kept), list/run/download API, Backups section on the Jobs & Cache settings page; new dependency `archiver` | `server/lib/backups.ts`, `server/routes/settings/index.ts`, `server/job/schedule.ts`, `src/components/Settings/SettingsJobsCache/`, `seerr-api.yml`, `package.json` | Restore point before big changes; re-applied from `custom-v3.4.1` (57f88e67) |
| 2026-12-12 | Flags: `downloading` / `tobuy` marks per title (`media_flag`), toggle API, grid toggles and badges, Downloading and To Buy tabs; `downloading` clears itself when a title becomes available | `server/entity/MediaFlag.ts`, `server/routes/grid.ts`, `server/subscriber/MediaSubscriber.ts`, `src/components/MediaGridPage/`, `src/pages/requests/`, `seerr-api.yml` | Track what is being grabbed and what to buy; re-applied from `custom-v3.4.1` (1ccfd889), with the auto-clear moved onto upstream's nested-transaction helper |
| 2026-12-12 | Disc sources and logs: per-season source records (disc, remux, encode) with unlimited text logs, `/sources` API with zip export, a sources button on each season row and on movie pages | `server/entity/MediaSource.ts`, `server/entity/SourceLog.ts`, `server/routes/sources.ts`, `src/components/SourcesManager/`, `src/components/TvDetails/`, `src/components/MovieDetails/`, `seerr-api.yml` | Record where each copy came from; re-applied from `custom-v3.4.1` (d0b89ce3) |
| 2026-12-12 | Order-awareness: aired, DVD and absolute orderings stored as episode lists, detected per series from the Jellyfin library (manual override available), season completeness graded in the library's ordering, season lists and episode panels shown in the effective ordering | `server/lib/orderdetection.ts`, `server/lib/metadatarefresh.ts`, `server/api/tvdb/index.ts`, `server/lib/scanners/jellyfin/index.ts`, `server/routes/grid.ts`, `server/routes/sources.ts`, `src/components/TvDetails/`, `src/components/SourcesManager/`, `seerr-api.yml` | Disc-ordered libraries stop reading as incomplete; re-applied from `custom-v3.4.1` (885ff685, 284846fd, dc6b5052, 975e4a5f, order half of 6e06713f, 4e4df74c, 58bcb40b, b57b3252) onto upstream's current Jellyfin scanner |
| 2026-12-12 | Versions: deliberate Jellyfin duplicates ("Title - 480p") recorded as versions (`media_version`), only the main copy drives availability, versions panel on show and movie pages, sources can carry a version label | `server/entity/MediaVersion.ts`, `server/lib/versiontracker.ts`, `server/lib/scanners/jellyfin/index.ts`, `server/api/jellyfin.ts`, `server/routes/grid.ts`, `server/routes/sources.ts`, `src/components/VersionsPanel/`, `seerr-api.yml` | Keep several copies of a title without confusing availability; re-applied from `custom-v3.4.1` (c91efcab, versions half of 6e06713f); the show year is read type-safely because upstream's scan-only show details no longer type an air date |
