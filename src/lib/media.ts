import { useEffect, useState } from 'react';
import { tmdb } from './tmdb';
import { MediaType, Movie } from '@/types/movie';

// Standard TMDB genre IDs so tags render immediately while live lists load
const FALLBACK_MOVIE_GENRES: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

const FALLBACK_TV_GENRES: Record<number, string> = {
  10759: 'Action & Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  10762: 'Kids',
  9648: 'Mystery',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
  37: 'Western',
};

export interface GenreMaps {
  movie: Record<number, string>;
  tv: Record<number, string>;
}

let cachedGenreMaps: GenreMaps | null = null;
let inflightPromise: Promise<GenreMaps> | null = null;

export const getGenreMaps = async (): Promise<GenreMaps> => {
  if (cachedGenreMaps) return cachedGenreMaps;
  if (inflightPromise) return inflightPromise;

  inflightPromise = Promise.allSettled([
    tmdb.getGenres('movie'),
    tmdb.getGenres('tv'),
  ]).then(([movieRes, tvRes]) => {
    const movieMap: Record<number, string> = { ...FALLBACK_MOVIE_GENRES };
    const tvMap: Record<number, string> = { ...FALLBACK_TV_GENRES };

    if (movieRes.status === 'fulfilled' && Array.isArray(movieRes.value?.genres)) {
      for (const g of movieRes.value.genres) {
        if (g?.id && g?.name) movieMap[g.id] = g.name;
      }
    }

    if (tvRes.status === 'fulfilled' && Array.isArray(tvRes.value?.genres)) {
      for (const g of tvRes.value.genres) {
        if (g?.id && g?.name) tvMap[g.id] = g.name;
      }
    }

    cachedGenreMaps = { movie: movieMap, tv: tvMap };
    return cachedGenreMaps;
  }).finally(() => {
    inflightPromise = null;
  });

  return inflightPromise;
};

export const useGenreMaps = (): GenreMaps => {
  const [maps, setMaps] = useState<GenreMaps>(
    cachedGenreMaps ?? { movie: FALLBACK_MOVIE_GENRES, tv: FALLBACK_TV_GENRES }
  );

  useEffect(() => {
    let cancelled = false;
    getGenreMaps().then((loaded) => {
      if (!cancelled) setMaps(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return maps;
};

export const getMediaYear = (item: Pick<Movie, 'release_date' | 'first_air_date'>): string | null => {
  const rawDate = item.release_date || item.first_air_date;
  if (!rawDate) return null;
  const year = rawDate.split('-')[0];
  return /^\d{4}$/.test(year) ? year : null;
};

export const getMediaTitle = (item: Pick<Movie, 'title' | 'name'>): string =>
  item.title || item.name || 'Untitled';

export const getMediaScore = (voteAverage?: number | null): number =>
  typeof voteAverage === 'number' && Number.isFinite(voteAverage) ? voteAverage : 0;

export const getGenreNames = (
  genreIds: number[] | undefined,
  mediaType: MediaType,
  genreMaps: GenreMaps,
  limit = 2
): string[] => {
  if (!Array.isArray(genreIds) || genreIds.length === 0) return [];
  const map = mediaType === 'tv' ? genreMaps.tv : genreMaps.movie;
  const names: string[] = [];
  for (const id of genreIds) {
    const label = map[id];
    if (label && !names.includes(label)) {
      names.push(label);
      if (names.length >= limit) break;
    }
  }
  return names;
};

export const isPlayableMedia = (item: unknown): item is Movie & { media_type: MediaType } => {
  if (typeof item !== 'object' || item === null) return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'number' &&
    (candidate.media_type === 'movie' || candidate.media_type === 'tv') &&
    Boolean(candidate.title || candidate.name)
  );
};
