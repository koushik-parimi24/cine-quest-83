import { Movie } from '@/types/movie';
import { getImageUrl } from '@/lib/tmdb';
import { getMediaScore, getMediaTitle, getMediaYear } from '@/lib/media';
import { useNavigate } from 'react-router-dom';
import { Play, Plus, Check, Star, Film, Tv } from 'lucide-react';
import { toast } from 'sonner';
import { useWatchlist } from '@/hooks/useWatchlist';
import { useMemo, useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { motion } from 'framer-motion';
import { watchHistory } from '@/lib/watchHistory';

interface MovieCardProps {
  movie: Movie;
  mediaType: 'movie' | 'tv';
  showProgress?: boolean;
  genres?: string[];
  hidePosterTypeBadge?: boolean;
}

export const MovieCard = ({
  movie,
  mediaType,
  showProgress = true,
  genres = [],
  hidePosterTypeBadge = false,
}: MovieCardProps) => {
  const navigate = useNavigate();
  const { user, watchlist, add, remove } = useWatchlist();
  const title = getMediaTitle(movie);
  const year = getMediaYear(movie);
  const score = getMediaScore(movie.vote_average);
  const isTv = mediaType === 'tv';
  const [isHovered, setIsHovered] = useState(false);

  const progress = useMemo(() => {
    if (!showProgress) return 0;
    const history = watchHistory.getAll();
    const entry = history.find((h) => h.id === movie.id && h.mediaType === mediaType);
    return entry?.progress || 0;
  }, [movie.id, mediaType, showProgress]);

  const isInWatchLater = useMemo(
    () => watchlist.some((item) => item.media_id === movie.id),
    [watchlist, movie.id]
  );

  const handleWatchLater = async (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!user) {
      toast.error('Please login to add to watchlist', {
        action: {
          label: 'Login',
          onClick: async () => {
            await supabase.auth.signInWithOAuth({
              provider: 'google',
              options: { redirectTo: window.location.href },
            });
          },
        },
      });
      return;
    }

    try {
      if (isInWatchLater) {
        await remove(movie.id);
        toast.success('Removed from Watch Later');
      } else {
        await add({
          media_id: movie.id,
          media_type: mediaType,
          title: movie.title || movie.name,
          original_title: movie.title,
          original_name: movie.name,
          poster_path: movie.poster_path || undefined,
          release_date: movie.release_date,
          first_air_date: movie.first_air_date,
          vote_average: score,
        });
        toast.success('Added to Watch Later');
      }
    } catch (error: any) {
      console.error('Watchlist error:', error);
      toast.error(error?.message || 'Failed to update watchlist');
    }
  };

  return (
    <motion.div
      className="relative w-full h-full flex flex-col cursor-pointer group"
      onClick={() => navigate(`/${mediaType}/${movie.id}`)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.15 }}
    >
      <div
        className={`relative overflow-hidden border-3 border-foreground bg-card transition-all duration-150 md:group-hover:-translate-y-1.5 ${
          isHovered
            ? 'md:shadow-[7px_7px_0px_hsl(var(--primary))] shadow-[3px_3px_0px_hsl(var(--foreground))]'
            : 'shadow-[3px_3px_0px_hsl(var(--foreground))] sm:shadow-[4px_4px_0px_hsl(var(--foreground))]'
        }`}
      >
        <img
          src={getImageUrl(movie.poster_path, 'w500')}
          alt={title}
          className="w-full aspect-[2/3] object-cover bg-muted block"
          loading="lazy"
        />

        {/* Desktop Hover Overlay */}
        <div
          className={`absolute inset-0 hidden md:flex bg-black/85 flex-col justify-end p-3 transition-opacity duration-150 ${
            isHovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <h3 className="font-black text-white text-sm uppercase tracking-tight line-clamp-2 mb-2">
            {title}
          </h3>

          <div className="flex flex-wrap items-center gap-1.5 mb-2.5 text-[10px]">
            <span
              className={`px-1.5 py-0.5 font-black uppercase border border-white/30 ${
                isTv ? 'bg-secondary text-secondary-foreground' : 'bg-accent text-accent-foreground'
              }`}
            >
              {isTv ? 'TV SHOW' : 'MOVIE'}
            </span>
            {year && (
              <span className="bg-white text-black px-1.5 py-0.5 font-black">
                {year}
              </span>
            )}
            {score > 0 && (
              <span className="bg-primary text-primary-foreground px-1.5 py-0.5 font-black inline-flex items-center gap-0.5">
                <Star className="h-2.5 w-2.5 fill-current" />
                {score.toFixed(1)}
              </span>
            )}
          </div>

          {genres.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {genres.slice(0, 2).map((genre) => (
                <span
                  key={genre}
                  className="px-1.5 py-0.5 text-[10px] font-bold uppercase text-white/90 bg-white/15 border border-white/25"
                >
                  {genre}
                </span>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              className="flex-1 py-2 bg-primary text-primary-foreground font-black text-xs uppercase border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition-all duration-100 flex items-center justify-center gap-1"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/${mediaType}/${movie.id}`);
              }}
            >
              <Play className="h-3 w-3 fill-current" />
              PLAY
            </button>
            <button
              type="button"
              className="p-2 bg-accent text-accent-foreground border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition-all duration-100"
              onClick={handleWatchLater}
              aria-label={isInWatchLater ? 'Remove from watch later' : 'Add to watch later'}
            >
              {isInWatchLater ? (
                <Check className="h-4 w-4" strokeWidth={3} />
              ) : (
                <Plus className="h-4 w-4" strokeWidth={3} />
              )}
            </button>
          </div>
        </div>

        {/* Media Type Badge (Top Left) */}
        {!hidePosterTypeBadge && (
          <div
            className={`absolute top-0 left-0 px-1.5 py-1 font-black text-[10px] leading-none uppercase border-r-2 border-b-2 border-foreground inline-flex items-center gap-1 transition-opacity duration-150 ${
              isTv
                ? 'bg-secondary text-secondary-foreground'
                : 'bg-accent text-accent-foreground'
            } ${isHovered ? 'md:opacity-0' : 'opacity-100'}`}
          >
            {isTv ? (
              <Tv className="h-2.5 w-2.5 hidden sm:block" strokeWidth={2.5} />
            ) : (
              <Film className="h-2.5 w-2.5 hidden sm:block" strokeWidth={2.5} />
            )}
            <span>{isTv ? 'TV' : 'MOVIE'}</span>
          </div>
        )}

        {/* Score Badge (Top Right) */}
        {score > 0 && (
          <div
            className={`absolute top-0 right-0 bg-primary text-primary-foreground px-1.5 py-1 font-black text-[10px] leading-none border-l-2 border-b-2 border-foreground inline-flex items-center gap-0.5 transition-opacity duration-150 ${
              isHovered ? 'md:opacity-0' : 'opacity-100'
            }`}
          >
            <Star className="h-2.5 w-2.5 fill-current" />
            <span>{score.toFixed(1)}</span>
          </div>
        )}

        {/* Mobile Quick Watchlist Toggle */}
        <button
          type="button"
          className={`md:hidden absolute ${progress > 0 ? 'bottom-3' : 'bottom-1.5'} right-1.5 h-8 w-8 flex items-center justify-center border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all duration-100 ${
            isInWatchLater
              ? 'bg-primary text-primary-foreground'
              : 'bg-accent text-accent-foreground'
          }`}
          onClick={handleWatchLater}
          aria-label={isInWatchLater ? 'Remove from watch later' : 'Add to watch later'}
        >
          {isInWatchLater ? (
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          ) : (
            <Plus className="h-3.5 w-3.5" strokeWidth={3} />
          )}
        </button>

        {progress > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-2 bg-muted border-t-2 border-foreground">
            <div className="h-full bg-accent" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>

      {/* Metadata Below Poster */}
      <div className="mt-2.5 space-y-1.5 flex-1 flex flex-col">
        <h3 className="font-black text-xs sm:text-sm uppercase tracking-tight leading-snug line-clamp-2">
          {title}
        </h3>

        <div className="flex flex-wrap items-center gap-1 mt-auto">
          {year && (
            <span className="px-1.5 py-0.5 text-[10px] font-black bg-foreground text-background leading-none">
              {year}
            </span>
          )}
          <span
            className={`px-1.5 py-0.5 text-[10px] font-black uppercase border border-foreground leading-none ${
              isTv
                ? 'bg-secondary/90 text-secondary-foreground'
                : 'bg-muted text-foreground'
            }`}
          >
            {isTv ? 'TV SHOW' : 'MOVIE'}
          </span>
          {genres.slice(0, 2).map((genre) => (
            <span
              key={genre}
              className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-card text-muted-foreground border border-foreground/40 leading-none max-w-full truncate"
            >
              {genre}
            </span>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default MovieCard;
