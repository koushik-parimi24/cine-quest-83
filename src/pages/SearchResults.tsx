import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { tmdb } from '@/lib/tmdb';
import { getGenreNames, isPlayableMedia, useGenreMaps } from '@/lib/media';
import { Movie, MediaType } from '@/types/movie';
import { Navbar } from '@/components/Navbar';
import { MovieCard } from '@/components/MovieCard';
import { SkeletonCard } from '@/components/SkeletonCard';
import { Search, Film, Tv, Sparkles, X, Loader2, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';

type SearchTab = 'all' | 'movie' | 'tv';
type SearchItem = Movie & { media_type: MediaType };

const normalizeTab = (raw: string | null): SearchTab => {
  if (raw === 'movie' || raw === 'tv') return raw;
  return 'all';
};

const dedupeItems = (items: SearchItem[]): SearchItem[] => {
  const seen = new Set<string>();
  const unique: SearchItem[] = [];
  for (const item of items) {
    const key = `${item.media_type}-${item.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  return unique;
};

const SearchResults = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const genreMaps = useGenreMaps();

  const query = (searchParams.get('q') || '').trim();
  const activeTab = normalizeTab(searchParams.get('type'));

  const [inputQuery, setInputQuery] = useState(query);
  const [results, setResults] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [counts, setCounts] = useState<{ all: number; movie: number; tv: number }>({
    all: 0,
    movie: 0,
    tv: 0,
  });
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    setInputQuery(query);
  }, [query]);

  // Fetch total counts for Movies and TV Shows whenever query changes
  useEffect(() => {
    if (!query) {
      setCounts({ all: 0, movie: 0, tv: 0 });
      return;
    }

    let cancelled = false;
    Promise.allSettled([
      tmdb.search(query, 'movie', 1),
      tmdb.search(query, 'tv', 1),
    ]).then(([movieRes, tvRes]) => {
      if (cancelled) return;
      const movieTotal =
        movieRes.status === 'fulfilled' ? Number(movieRes.value?.total_results || 0) : 0;
      const tvTotal =
        tvRes.status === 'fulfilled' ? Number(tvRes.value?.total_results || 0) : 0;
      setCounts({
        movie: movieTotal,
        tv: tvTotal,
        all: movieTotal + tvTotal,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [query, retryToken]);

  // Fetch active tab results
  useEffect(() => {
    if (!query) {
      setResults([]);
      setError(null);
      setLoading(false);
      setPage(1);
      setTotalPages(1);
      return;
    }

    let cancelled = false;

    const loadInitial = async () => {
      setLoading(true);
      setError(null);
      setResults([]);
      setPage(1);

      try {
        if (activeTab === 'all') {
          const response = await tmdb.searchMulti(query, 1);
          if (cancelled) return;
          const playable = (response?.results || []).filter(isPlayableMedia) as SearchItem[];
          setResults(dedupeItems(playable));
          setTotalPages(Number(response?.total_pages || 1));
        } else {
          const response = await tmdb.search(query, activeTab, 1);
          if (cancelled) return;
          const items: SearchItem[] = ((response?.results || []) as Movie[])
            .filter((item) => item && typeof item.id === 'number' && (item.title || item.name))
            .map((item) => ({ ...item, media_type: activeTab }));
          setResults(dedupeItems(items));
          setTotalPages(Number(response?.total_pages || 1));
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Error searching:', err);
        setError('Could not load search results right now. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadInitial();

    return () => {
      cancelled = true;
    };
  }, [query, activeTab, retryToken]);

  const handleLoadMore = useCallback(async () => {
    if (!query || loadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setLoadingMore(true);

    try {
      let incoming: SearchItem[] = [];
      if (activeTab === 'all') {
        const response = await tmdb.searchMulti(query, nextPage);
        incoming = (response?.results || []).filter(isPlayableMedia) as SearchItem[];
        setTotalPages(Number(response?.total_pages || totalPages));
      } else {
        const response = await tmdb.search(query, activeTab, nextPage);
        incoming = ((response?.results || []) as Movie[])
          .filter((item) => item && typeof item.id === 'number' && (item.title || item.name))
          .map((item) => ({ ...item, media_type: activeTab }));
        setTotalPages(Number(response?.total_pages || totalPages));
      }
      setResults((prev) => dedupeItems([...prev, ...incoming]));
      setPage(nextPage);
    } catch (err) {
      console.error('Error loading more results:', err);
    } finally {
      setLoadingMore(false);
    }
  }, [query, activeTab, page, totalPages, loadingMore]);

  const handleSearch = (newQuery: string) => {
    const trimmed = newQuery.trim();
    if (!trimmed) return;
    const nextParams = new URLSearchParams({ q: trimmed });
    if (activeTab !== 'all') nextParams.set('type', activeTab);
    navigate(`/search?${nextParams.toString()}`);
  };

  const handleInlineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(inputQuery);
  };

  const handleTabChange = (tab: SearchTab) => {
    const nextParams = new URLSearchParams(searchParams);
    if (tab === 'all') {
      nextParams.delete('type');
    } else {
      nextParams.set('type', tab);
    }
    setSearchParams(nextParams);
  };

  const tabs: { key: SearchTab; label: string; count: number; icon: typeof Sparkles }[] = [
    { key: 'all', label: 'ALL', count: counts.all, icon: Sparkles },
    { key: 'movie', label: 'MOVIES', count: counts.movie, icon: Film },
    { key: 'tv', label: 'TV SHOWS', count: counts.tv, icon: Tv },
  ];

  const activeCount = counts[activeTab];

  return (
    <div className="min-h-screen bg-background">
      <Navbar onSearch={handleSearch} />

      <main className="container mx-auto px-3 sm:px-4 lg:px-8 pt-20 sm:pt-24 pb-16">
        {/* Search Header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4 mb-6"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 bg-secondary text-secondary-foreground border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] flex-shrink-0">
              <Search className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.5} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black uppercase tracking-tight leading-tight break-words">
                {query ? `RESULTS FOR "${query}"` : 'SEARCH MOVIES & TV SHOWS'}
              </h1>
              {query && !loading && !error && (
                <p className="text-muted-foreground text-xs sm:text-sm font-bold uppercase mt-1">
                  SHOWING {results.length}
                  {activeCount > results.length ? ` OF ${activeCount.toLocaleString()}` : ''}{' '}
                  {activeTab === 'movie'
                    ? 'MOVIES'
                    : activeTab === 'tv'
                    ? 'TV SHOWS'
                    : 'MOVIES & TV SHOWS'}
                </p>
              )}
            </div>
          </div>

          {/* Inline Search Bar for easy mobile refinement */}
          <form onSubmit={handleInlineSubmit} className="flex items-stretch gap-2 max-w-2xl">
            <div className="relative flex-1 min-w-0">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none"
                strokeWidth={2.5}
              />
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="Search any movie or TV show..."
                aria-label="Refine search"
                className="w-full h-11 sm:h-12 pl-9 pr-9 bg-card border-3 border-foreground text-base sm:text-sm font-bold placeholder:text-muted-foreground focus:outline-none focus:shadow-[4px_4px_0px_hsl(var(--primary))] transition-all duration-100"
              />
              {inputQuery && (
                <button
                  type="button"
                  onClick={() => setInputQuery('')}
                  aria-label="Clear input"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" strokeWidth={3} />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!inputQuery.trim()}
              className="px-4 sm:px-6 h-11 sm:h-12 bg-primary text-primary-foreground text-xs sm:text-sm font-black uppercase border-3 border-foreground shadow-[3px_3px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[3px] hover:translate-y-[3px] transition-all duration-100 disabled:opacity-50 flex-shrink-0"
            >
              SEARCH
            </button>
          </form>

          {/* Media Type Filter Tabs */}
          {query && (
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleTabChange(tab.key)}
                    className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-black uppercase border-2 border-foreground transition-all duration-100 ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-[3px_3px_0px_hsl(var(--foreground))]'
                        : 'bg-card text-foreground hover:bg-muted shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={2.5} />
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] leading-none border border-foreground ${
                          isActive
                            ? 'bg-accent text-accent-foreground'
                            : 'bg-muted text-foreground'
                        }`}
                      >
                        {tab.count > 999 ? '999+' : tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Content States */}
        {!query ? (
          <div className="text-center py-14">
            <div className="inline-block p-4 bg-muted border-3 border-foreground shadow-[4px_4px_0px_hsl(var(--foreground))] mb-5">
              <Search className="h-10 w-10 sm:h-14 sm:w-14 text-muted-foreground" strokeWidth={1.75} />
            </div>
            <p className="text-base sm:text-xl font-black uppercase">
              TYPE A TITLE TO START SEARCHING
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground font-bold uppercase mt-2">
              FIND MOVIES, SERIES, ANIME &amp; MORE
            </p>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-5 md:gap-6 pt-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-14 space-y-4">
            <div className="inline-block p-4 bg-destructive/15 border-3 border-foreground shadow-[4px_4px_0px_hsl(var(--foreground))]">
              <Search className="h-10 w-10 text-destructive" strokeWidth={2} />
            </div>
            <p className="text-base sm:text-lg font-black uppercase text-destructive">
              {error}
            </p>
            <button
              type="button"
              onClick={() => setRetryToken((t) => t + 1)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-xs sm:text-sm font-black uppercase border-2 border-foreground shadow-[3px_3px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[3px] hover:translate-y-[3px] transition-all duration-100"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
              RETRY
            </button>
          </div>
        ) : results.length > 0 ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-5 md:gap-6 pt-2 pb-8"
            >
              {results.map((item, index) => (
                <motion.div
                  key={`${item.media_type}-${item.id}`}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.02, 0.24) }}
                  className="h-full"
                >
                  <MovieCard
                    movie={item}
                    mediaType={item.media_type}
                    genres={getGenreNames(item.genre_ids, item.media_type, genreMaps, 2)}
                  />
                </motion.div>
              ))}
            </motion.div>

            {page < totalPages && (
              <div className="flex justify-center pt-2 pb-6">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-secondary text-secondary-foreground text-xs sm:text-sm font-black uppercase border-3 border-foreground shadow-[4px_4px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[4px] hover:translate-y-[4px] transition-all duration-100 disabled:opacity-60"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      LOADING...
                    </>
                  ) : (
                    'LOAD MORE RESULTS'
                  )}
                </button>
              </div>
            )}
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-14 space-y-3"
          >
            <div className="inline-block p-4 bg-muted border-3 border-foreground shadow-[4px_4px_0px_hsl(var(--foreground))] mb-2">
              <Search className="h-10 w-10 sm:h-14 sm:w-14 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <p className="text-lg sm:text-xl font-black uppercase text-muted-foreground">
              NO {activeTab === 'movie' ? 'MOVIES' : activeTab === 'tv' ? 'TV SHOWS' : 'RESULTS'} FOUND
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground font-bold uppercase">
              TRY A DIFFERENT SEARCH TERM
              {activeTab !== 'all' && counts.all > 0 ? ' OR SWITCH FILTER TAB' : ''}
            </p>
            {activeTab !== 'all' && counts.all > 0 && (
              <button
                type="button"
                onClick={() => handleTabChange('all')}
                className="mt-2 px-4 py-2 bg-primary text-primary-foreground text-xs font-black uppercase border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]"
              >
                VIEW ALL RESULTS
              </button>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
};

export default SearchResults;
