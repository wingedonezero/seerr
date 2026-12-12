# Re-applying custom-v3.4.1 onto upstream v3.5.2: commit-by-commit review

Compared: your branch `custom-v3.4.1` (b57b3252) against `main` (upstream v3.5.2, 18a90b4e).
Your work sits on upstream commit 39ff48c6 (Aug 11, 13 commits past v3.4.1). Upstream has about 115 real commits between that point and v3.5.2.

How this was checked: I read each of your commits, read what upstream changed in the same files and the code your files call, test-merged pieces in a local copy, and ran a static check that every import in your files still exists in v3.5.2. I did not install dependencies, build, or run tests, so "carries over" means "nothing upstream changed that it depends on", not "proven to run".

## Inventory: what you added, and whether v3.5.2 has it

In commit order. "Yours alone" means nothing in v3.5.2, in upstream's development branch, or in any upstream work branch does the same job.

| # | Feature or fix | What it does for you | Commits | Status against v3.5.2 | What that means |
|---|---|---|---|---|---|
| 1 | Fork setup | Your own Docker image built on every push to main, upstream's 18 workflows removed, and FORK.md logging every change | b0e6130f, e163f984, 7ef7e978 | Yours alone | Re-apply. The workflow removal is redone against upstream's current files |
| 2 | Per-episode availability | Tracks which episodes you have, not only whole seasons | c756232c (merge of an upstream work branch) | Not in v3.5.2. Still an upstream work branch, and it has changed a lot since you merged it | Take upstream's current version of the branch in place of your August copy |
| 3 | Cross-listed specials fix | Stops a complete season reading as partial when Jellyfin lists a special inside it (12 episodes + OVA counted as 13) | 489c1032, c856d135 | Upstream has it, done differently (#3697, in v3.5.2) | Drop, after one check on the show you found it with |
| 4 | Phantom specials fix | Stops specials that don't exist from blocking a season request | 6df6950c (picked from upstream before release) | Upstream has it (#3351, in v3.5.2) | Drop |
| 5 | More request sort options | Sort the request list by title, release date, popularity or rating | fef4430a (picked from an upstream work branch) | Not in v3.5.2. The upstream branch is unmerged and untouched since June. v3.5.2 only sorts by added or modified | Re-apply if you still want it. Your own Requests page no longer uses that list |
| 6 | Test cache ignore | Keeps a folder made by local test runs out of git | 9fcf4445 | Yours alone | Re-apply as is |
| 7 | Local metadata store | Keeps titles, posters, genres, runtime and per-episode details in your own database with a daily refresh, so pages work without calling out, and detects new seasons | 54588dfc (server half), e9631b4d | Yours alone | Re-apply with small adjustments |
| 8 | Grid Requests page and Library page | Poster-grid Requests page with To Get, Partial and New Seasons tabs, bulk delete, and a new Library page for browsing what you own | 54588dfc (UI half), bd45c739, 928b7333 | Yours alone. Upstream's new "hide already requested media" setting is a Discover filter and unrelated | Re-apply. The UI half needs no changes |
| 9 | Episode table de-duplication fix | Removed duplicate episode rows so a unique rule could be added | 9a5ff33b | Upstream's branch now has the unique rule built in | Drop, since you are following upstream |
| 10 | Backups | Daily zip of the database and settings, last 14 kept, with a section on the Jobs page | 57f88e67 | Yours alone. Upstream only documents how to back up by hand | Re-apply with small adjustments |
| 11 | Flags | "Downloading" and "To buy" marks on titles, with tabs for each. Downloading clears itself when the title arrives | 1ccfd889 | Yours alone | Re-apply with small adjustments |
| 12 | Disc sources and logs | Record which disc, remux or encode each season or movie came from, with text logs and a zip export | d0b89ce3 | Yours alone | Re-apply with small adjustments |
| 13 | Order-awareness | Works out whether a show in your library is numbered in aired, DVD or absolute order and judges completeness in that order, so a 19-episode DVD season stops reading as 19 of 20 | 885ff685, dc6b5052, 975e4a5f, 6e06713f (half), b57b3252 | Yours alone. The nearest upstream work is an unmerged branch that lets a user map one season to its TVDB number when a request fails, which is a different job | Re-apply with small adjustments |
| 14 | Order display | Season lists on a show's page follow the detected order, with a control to change it | 284846fd, 4e4df74c, 58bcb40b | Yours alone | Re-apply with one small adjustment |
| 15 | Versions | Recognises deliberate duplicates in Jellyfin ("Title - 1080p", Director's Cut), lets only the main copy set the status, and lists each version's files | c91efcab, 6e06713f (half) | Yours alone for Jellyfin. Upstream has Plex-only work in this area, none of it in v3.5.2 | Re-apply with small adjustments |

Counts: 10 are yours alone, 2 are in v3.5.2 already (items 3 and 4), and 3 exist only on upstream work branches (items 2, 5 and 9).

The upstream branches you built on, re-checked:

- **Episode availability** (`feat-episode-availability-media-scanners`): not merged into v3.5.2 or into upstream's development branch. Upstream is still working on it: your copy is from Aug 18, theirs was last rebuilt on Oct 10, and the branch underneath it was rebased again on Nov 23. One part of it (Sonarr tracking) was merged and then reverted on Sep 18. So it is alive, unfinished, and may change again.
- **Phantom specials** (#3351): merged, in v3.5.2.
- **Request sorting** (`feat/add-requests-sorting-options`): unmerged, last touched Jun 20. Looks stalled.

## Summary by commit

| Verdict | Commits |
|---|---|
| Carries over as is | 10 |
| Carries over with small adjustments | 11 |
| Needs rework | 1 |
| No longer needed | 4 |

You said to follow upstream, so this now assumes upstream's current episode-availability branch and its migration, with no attempt to keep the database on your server.

Your own features (grid and Library pages, backups, flags, disc sources, order-awareness, versions) live almost entirely in your own files, and upstream did not change the shared pieces they call. The work is in four places upstream changed underneath you, listed next.

## Four upstream changes that affect several of your commits

These do not show up as merge conflicts. Each commit "applies cleanly" and would then fail at build time or at runtime.

1. **Database entities must now be registered by hand.** Upstream commit 0f79ee66 replaced the automatic entity discovery in `server/datasource.ts` with an explicit list. Your six new tables (MediaMetadata, MetadataEpisode, MediaFlag, MediaSource, SourceLog, MediaVersion) are not in that list, so the app would start and then fail the first time any of them is used. Fix: one import and one list entry per entity, added in the commit that introduces it.

2. **All seven of your SQLite migrations rebuild the push-subscription table.** The migration generator added a rebuild of `user_push_subscription` to each one, and each ends by putting back a unique constraint on `auth`. Upstream removed that constraint in v3.5.x (new migration `DropPushSubscriptionAuthUnique`, fixing web push on shared browsers) and says in the migration that the generated rebuild "re-adds it and never converges". On a new database your migrations run after theirs and would undo the fix. Fix: delete those rebuild blocks from each of your SQLite migrations. Your Postgres migrations are clean.

3. **Your first migration touches the episode table before it exists.** `AddMediaMetadataTable` (SQLite) de-duplicates and rebuilds the `episode` table to add a unique constraint. That table comes from upstream's unreleased episode-availability branch. Upstream has since regenerated that branch's migration with a later timestamp (1790426648839, was 1780843239768) and it now includes the unique constraint itself. With upstream's current branch, your block runs first on a new database, finds no `episode` table, and the migration fails. Fix: delete that block from `AddMediaMetadataTable`. Upstream's migration already does what it was for.

4. **TMDB lookups in scanners now return a trimmed type.** Upstream commit 59ad5f19 gave library scans their own cache tier, and the Jellyfin scanner's show object is now `TmdbTvScanDetails`, which only declares id, name, seasons, external ids and keywords. Your Versions code reads `tvShow.first_air_date` in the scanner, which no longer type-checks. The value is still present at runtime. Fix: add the field to the interface or read it another way.

Also relevant: upstream moved to headlessui 2.2.10 and renamed `Disclosure.Panel` to `DisclosurePanel` and similar across the UI. Your own components do not use headlessui, so this only touches one hunk in TvDetails.

## Per feature group

### 1. Fork setup and housekeeping
Commits: b0e6130f (manifest + build workflow), e163f984 and 7ef7e978 (FORK.md log entries), 9fcf4445 (.gitignore).

- **b0e6130f: small adjustments.** It deletes upstream's workflow files; upstream has edited all of them since and added `actions.lock`, so the delete has to be redone against the current set (19 workflows plus the lock file). Your `build.yml` still fits upstream's Dockerfile: the `COMMIT_TAG` and `SOURCE_DATE_EPOCH` build arguments are still there. FORK.md's "Forked from" line needs the new base.
- **e163f984, 7ef7e978, 9fcf4445: as is.** Fold the two FORK.md commits into whichever feature they describe, or into one manifest commit.

### 2. Episode availability (upstream's unreleased branch)
Commit: c756232c, the merge of `feat-episode-availability-media-scanners` at 6e41f8f9.

- **Needs rework, but there is an easier route than re-applying it.** Upstream still has not released this feature. Re-applying your old merge conflicts in 13 files, because v3.5.2 reworked the base scanner, Sonarr and Plex scanners and availability sync underneath it.
- Upstream has rebased the same branch onto newer code (now at b90f2009, Oct 10, 57 commits) and kept developing it: availability sync and the base scanner changed a lot, and tests were added. Merging that current branch into v3.5.2 conflicts in only 3 places, all small: two methods added at the same spot in `baseScanner.ts` (keep both), three lines in the Sonarr scanner, two lines in its test. It already registers the Episode entity (point 1 above).
- I checked that your later Jellyfin scanner changes (order-awareness, versions) sit cleanly on top of the new branch's version of that file.
- Upstream renamed the migration that creates the episode table. Because you are following upstream and testing in a separate Docker with a new database, that is fine. The database on your server has the old migration recorded, so it cannot simply be pointed at the new build.

### 3. Jellyfin cross-listed specials fix
Commits: 489c1032, plus c856d135 which fixes its typing.

- **Probably no longer needed.** Your fix drops episodes whose `ParentIndexNumber` does not match the season being scanned. Upstream fixed the same symptom in the Jellyfin API client (7bfc90f5, #3697): `getEpisodes` now drops items whose `SeasonId` is not the requested season. A special cross-listed into season 1 belongs to the specials season, so upstream's filter should remove it before your filter sees it.
- Worth confirming on the show you found it with (the 12 + OVA case) before dropping. If you keep it as a second guard, fold c856d135 into 489c1032.

### 4. Phantom specials cherry-pick
Commit: 6df6950c.

- **No longer needed.** Upstream merged its final version as 7997f756 (#3351), which is in v3.5.2. Re-applying yours produces an empty commit.

### 5. Request sorting cherry-pick
Commit: fef4430a (upstream's unmerged `feat/requests-sorting` branch).

- **Small adjustments.** Two conflict hunks in `server/routes/request.ts`. Upstream rewrote that route's sort handling (53e45647 sorts by creation date, plus several request-safety fixes around it). Taking the cherry-pick's side in both hunks is right, since it already includes the id tie-break upstream added. Upstream's branch has not moved since June, so it is not merged upstream either.
- See decision 3: your Requests page no longer uses the list this feature extends.

### 6. Local metadata, grid API, Requests and Library pages
Commits: 54588dfc (media_metadata table, refresh job, grid API, MediaGridPage, new Requests and Library pages), 9a5ff33b (migration fix), bd45c739 (API spec), 928b7333 (tab count fix), e9631b4d (richer metadata + metadata_episode table).

- **54588dfc: small adjustments.** Register MediaMetadata (point 1). Strip the push-subscription rebuild from the SQLite migration (point 2). The wiring it adds to `schedule.ts`, `settings/index.ts`, `routes/index.ts`, the sidebar and the Jobs settings page all sits on lines upstream did not change in a conflicting way. The page components are self-contained and the shared components they import (Button, Badge, TitleCard, PageTitle, LoadingSpinner, useUser) are unchanged.
- **9a5ff33b: no longer needed.** This is the episode de-duplication block from point 3. Upstream's current episode migration creates the table with the unique rule, so the block and this fix both go.
- **bd45c739, 928b7333: as is.** Fold both into 54588dfc.
- **e9631b4d: small adjustments.** Register MetadataEpisode; strip the push-subscription rebuild from its SQLite migration.
- One thing to be aware of, not a blocker: the refresh job calls `tmdb.getTvShow` and `getMovie` for the whole library. Upstream's TMDB cache is now size-bounded, so a full refresh will push interactive entries out of it. It still works.

### 7. Backups
Commit: 57f88e67.

- **Small adjustments.** The only conflict is `package.json` and the lockfile, because upstream updated many dependencies (Next 16.4.2, sqlite3 v6, typeorm 0.3.31). Re-add `archiver` and `@types/archiver` with pnpm instead of merging the lockfile by hand. The settings route, schedule and Jobs page additions land cleanly. `VACUUM INTO` is unaffected by the sqlite3 upgrade as far as I can see, but I did not run it.
- It runs its query through the MediaMetadata repository, so it must come after group 6.

### 8. Flags (downloading / to buy)
Commit: 1ccfd889.

- **Small adjustments.** Register MediaFlag; strip the push-subscription rebuild from its SQLite migration.
- The auto-clear hook in `MediaSubscriber` fits upstream's rewrite of that file. Upstream moved all subscriber work onto the saving transaction's own connection (059008cb, 31b100dd), and your hook already uses `event.manager`, which is the pattern they moved to.

### 9. Disc sources and logs
Commit: d0b89ce3.

- **Small adjustments.** Register MediaSource and SourceLog; strip the push-subscription rebuild. The buttons added to TvDetails and MovieDetails apply cleanly on top of upstream's changes there (download polling and manage panel fix, debd54d7).

### 10. Order-awareness (aired / DVD / absolute)
Commits: 885ff685 (detection + availability in the effective order), 284846fd (season lists in that order), dc6b5052, 975e4a5f, 6e06713f (order half), 4e4df74c, 58bcb40b (fixes), b57b3252 (orderings as first-class lists).

- **885ff685: small adjustments.** Strip the push-subscription rebuild from `AddOrderColumns`. The TVDB client addition is untouched by upstream and inherits upstream's new user-agent header automatically.
- **284846fd: small adjustments.** One hunk in `TvDetails/index.tsx`: rename `Disclosure.Panel` to `DisclosurePanel` to match upstream's headlessui refactor (aa8e0de0).
- **dc6b5052, 975e4a5f, 6e06713f, 4e4df74c, 58bcb40b: as is.**
- **b57b3252: small adjustments.** Strip the push-subscription rebuild from `AddEpisodeOrderType`.
- Folding: b57b3252 rewrote most of `orderdetection.ts` (101 lines removed), so the detection fixes dc6b5052, 975e4a5f and the order half of 6e06713f are largely superseded by it. If you want a tidy history, squash 885ff685 + dc6b5052 + 975e4a5f + 6e06713f (order half) + b57b3252 into one "order-awareness" commit, and 284846fd + 4e4df74c + 58bcb40b into one "order display" commit. If you would rather keep them one by one, they apply in the original order.

### 11. Versions (deliberate Jellyfin duplicates)
Commits: c91efcab, plus the "movie version canonical fallback" half of 6e06713f.

- **c91efcab: small adjustments.** Register MediaVersion; strip the push-subscription rebuild; fix the `first_air_date` type error (point 4). The three fields it adds to the Jellyfin API types apply cleanly.
- Needs a real scan to confirm one behaviour: non-main versions return early from the scanner without updating status. Upstream added end-of-run clean-up that resets or declines things a scan did not see (8f2eceea, b185621e). The main version is still processed so this should be fine, but it is the one place where your logic and upstream's new logic meet at runtime.
- 6e06713f mixes an order fix and a versions fix. If you squash, split it between groups 10 and 11.

## Upstream's three new migrations against yours

- `DropPushSubscriptionAuthUnique` (SQLite, 1786619443939): conflicts in effect with all seven of your SQLite migrations, as in point 2.
- `RemapOverseerrDeletedStatus` (SQLite and Postgres): only updates status values in `season` and `media`. No overlap with your tables.
- Upstream also fixed three old table-copy migrations that filled new columns with the column's name as text (58318ecf). I checked your table-copy migrations for the same mistake and they do not have it.
- On your existing database, upstream's new migrations have older timestamps than ones you have already run. TypeORM runs any migration not yet recorded regardless of timestamp, so they will still run. I am going from how TypeORM 0.3 behaves, not from a test.

## Suggested order

1. Fork setup (group 1), with the workflow deletion redone.
2. Episode availability, by merging upstream's current branch (group 2).
3. Decide on the specials fix (group 3); skip phantom specials (group 4).
4. Request sorting, if you still want it (group 5).
5. Metadata, grid and pages (group 6).
6. Backups (group 7).
7. Flags (group 8).
8. Disc sources (group 9).
9. Order-awareness (group 10).
10. Versions (group 11).

This is your original order. Each of groups 6 to 11 gets its entity registration and migration clean-up in the same commit, so every step builds.

## Decisions for you

Settled by "just follow upstream": take upstream's current episode-availability branch and its migration, and test against a new database in a separate Docker. One thing to carry forward: the database on your server recorded the old episode migration, so moving it to the new build later needs a one-off fix-up, and upstream may rename that migration again when the feature is released.

Still open:

1. **Keep the request sorting cherry-pick?** Your Requests page is now the grid. The upstream request list that this feature adds sort options to is only used on the per-user requests page. Dropping it removes one conflict and 742 lines.
2. **Drop your cross-listed specials fix?** Upstream's fix should cover it. One scan of the show you found it with would confirm.
3. **Squash fixes into their features, or keep all the steps?** Squashing gives about 10 commits and makes the next upstream update easier.
