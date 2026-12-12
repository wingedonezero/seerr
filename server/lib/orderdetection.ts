import { getRepository } from '@server/datasource';
import MediaMetadata from '@server/entity/MediaMetadata';
import MetadataEpisode from '@server/entity/MetadataEpisode';
import logger from '@server/logger';

/**
 * Episode-order detection — entirely from metadata, never the filesystem
 * (media disks stay asleep; Jellyfin answers from its own database).
 *
 * Each ordering is a first-class episode list: aired rows carry alternate
 * numbers where TVDB maps the same entity, and ordering-native rows hold
 * entities that exist only in one ordering (combined cuts modeled as their
 * own records). Detection scores the library's (season, episode, title)
 * tuples against each complete list; titles landing on the right numbers
 * count double. Ties go to aired; a manual override always wins.
 */

export interface JellyfinEpisodeTuple {
  seasonNumber: number;
  episodeNumber: number;
  /** last episode a combined file spans (IndexNumberEnd), if any */
  endEpisodeNumber?: number;
  name: string;
}

export interface OrderAssessment {
  /** '' when nothing could be detected */
  detected: string;
  /** override ?? detected ?? aired */
  effective: 'aired' | 'dvd' | 'absolute';
  /** the effective ordering's complete expected episode numbers per season */
  expectedNumbersBySeason: Map<number, Set<number>>;
  /**
   * Translation from effective-order position back to aired positions for
   * shared entities: "s:e" -> aired (season, episode) pairs. Used to grade
   * partially-complete seasons in the aired currency requests live in.
   */
  toAired: Map<string, [number, number][]>;
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const assessOrder = async (
  mediaType: 'movie' | 'tv',
  tmdbId: number,
  jellyfinEpisodes: JellyfinEpisodeTuple[]
): Promise<OrderAssessment | null> => {
  const metadataRepository = getRepository(MediaMetadata);
  const row = await metadataRepository.findOne({
    where: { tmdbId, mediaType },
  });
  if (!row) {
    return null;
  }
  const episodes = await getRepository(MetadataEpisode).find({
    where: { metadata: { id: row.id } },
  });
  if (episodes.length === 0 || jellyfinEpisodes.length === 0) {
    return null;
  }

  type Keyed = Map<string, string>; // "s:e" -> normalized title
  const airedMap: Keyed = new Map();
  const dvdMap: Keyed = new Map();
  const absoluteMap: Keyed = new Map();
  for (const ep of episodes) {
    const title = normalize(ep.title);
    if (ep.orderType === 'dvd') {
      dvdMap.set(`${ep.seasonNumber}:${ep.episodeNumber}`, title);
      continue;
    }
    if (ep.orderType === 'absolute') {
      absoluteMap.set(`1:${ep.episodeNumber}`, title);
      continue;
    }
    airedMap.set(`${ep.seasonNumber}:${ep.episodeNumber}`, title);
    if (ep.dvdSeasonNumber != null && ep.dvdEpisodeNumber != null) {
      dvdMap.set(`${ep.dvdSeasonNumber}:${ep.dvdEpisodeNumber}`, title);
    }
    if (ep.absoluteNumber != null) {
      absoluteMap.set(`1:${ep.absoluteNumber}`, title);
    }
  }

  const score = (map: Keyed): number => {
    let s = 0;
    for (const jf of jellyfinEpisodes) {
      const stored = map.get(`${jf.seasonNumber}:${jf.episodeNumber}`);
      if (stored !== undefined) {
        s += 1;
        if (stored && stored === normalize(jf.name)) {
          s += 2; // right title on the right number — the decisive signal
        }
      }
    }
    return s;
  };

  const airedScore = score(airedMap);
  const dvdScore = dvdMap.size > 0 ? score(dvdMap) : -1;
  const absoluteScore = absoluteMap.size > 0 ? score(absoluteMap) : -1;

  let detected = '';
  if (dvdScore > airedScore && dvdScore >= absoluteScore) {
    detected = 'dvd';
  } else if (absoluteScore > airedScore && absoluteScore > dvdScore) {
    detected = 'absolute';
  } else if (airedScore > 0) {
    detected = 'aired';
  }

  if (detected && detected !== row.detectedOrder) {
    await metadataRepository.update(
      { id: row.id },
      { detectedOrder: detected }
    );
    if (detected !== 'aired') {
      logger.info(
        `Detected ${detected.toUpperCase()} ordering for ${row.title || `tmdb:${tmdbId}`} (aired ${airedScore} / dvd ${dvdScore} / absolute ${absoluteScore})`,
        { label: 'Order Detection' }
      );
    }
  }

  const effective = (
    (row.orderOverride || detected || 'aired') === 'dvd'
      ? 'dvd'
      : (row.orderOverride || detected || 'aired') === 'absolute'
        ? 'absolute'
        : 'aired'
  ) as OrderAssessment['effective'];

  const orderMap =
    effective === 'dvd'
      ? dvdMap
      : effective === 'absolute'
        ? absoluteMap
        : airedMap;
  const expectedNumbersBySeason = new Map<number, Set<number>>();
  for (const key of orderMap.keys()) {
    const [s, e] = key.split(':').map(Number);
    const set = expectedNumbersBySeason.get(s) ?? new Set<number>();
    set.add(e);
    expectedNumbersBySeason.set(s, set);
  }

  const toAired = new Map<string, [number, number][]>();
  const addMapping = (key: string, s: number, e: number) => {
    const list = toAired.get(key) ?? [];
    list.push([s, e]);
    toAired.set(key, list);
  };
  for (const ep of episodes) {
    if (ep.orderType !== 'aired') {
      continue;
    }
    if (effective === 'dvd') {
      if (ep.dvdSeasonNumber != null && ep.dvdEpisodeNumber != null) {
        addMapping(
          `${ep.dvdSeasonNumber}:${ep.dvdEpisodeNumber}`,
          ep.seasonNumber,
          ep.episodeNumber
        );
      }
    } else if (effective === 'absolute') {
      if (ep.absoluteNumber != null) {
        addMapping(`1:${ep.absoluteNumber}`, ep.seasonNumber, ep.episodeNumber);
      }
    }
  }

  return { detected, effective, expectedNumbersBySeason, toAired };
};
