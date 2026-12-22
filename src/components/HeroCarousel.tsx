import { Movie } from '@/types/movie';
import { getBackdropUrl } from '@/lib/tmdb';
import { useEffect, useState, useMemo, useCallback } from 'react';
import { Play, Plus, Info, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useWatchlist } from '@/hooks/useWatchlist';
import { supabase } from '@/lib/supabaseClient';
import { motion, AnimatePresence } from 'framer-motion';

interface HeroCarouselProps {
  movies: Movie[];
  mediaType: 'movie' | 'tv';
}

const SLIDE_DURATION = 6000;

export const HeroCarousel = ({ movies, mediaType }: HeroCarouselProps) => {
  const navigate = useNavigate();
  const { user, watchlist, add, remove } = useWatchlist();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const featuredMovies = movies.slice(0, 5);
  const currentMovie = featuredMovies[currentIndex];

  const title = currentMovie?.title || currentMovie?.name || '';

  const isInWatchLater = useMemo(
    () => watchlist.some(item => item.media_id === currentMovie?.id),
    [watchlist, currentMovie?.id]
  );

  useEffect(() => {
    if (featuredMovies.length <= 1 || isHovered) return;

    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const newProgress = (elapsed / SLIDE_DURATION) * 100;

      if (newProgress >= 100) {
        setCurrentIndex((prev) => (prev + 1) % featuredMovies.length);
        setProgress(0);
      } else {
        setProgress(newProgress);
      }
    }, 50);

    return () => clearInterval(interval);
  }, [currentIndex, featuredMovies.length, isHovered]);

  const goToSlide = useCallback((index: number) => {
    setCurrentIndex(index);
    setProgress(0);
  }, []);

  const goToPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + featuredMovies.length) % featuredMovies.length);
    setProgress(0);
  }, [featuredMovies.length]);

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % featuredMovies.length);
    setProgress(0);
  }, [featuredMovies.length]);

  const handleWatchLater = async () => {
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

    if (!currentMovie?.id) {
      toast.error('Unable to add - movie ID missing');
      return;
    }

    try {
      if (isInWatchLater) {
        await remove(currentMovie.id);
        toast.success('Removed from Watch Later');
      } else {
        await add({
          media_id: currentMovie.id,
          media_type: mediaType,
          title: currentMovie.title || currentMovie.name,
          original_title: currentMovie.title,
          original_name: currentMovie.name,
          poster_path: currentMovie.poster_path || undefined,
          release_date: currentMovie.release_date,
          first_air_date: currentMovie.first_air_date,
          vote_average: currentMovie.vote_average,
        });
        toast.success('Added to Watch Later');
      }
    } catch (error: any) {
      console.error('Watchlist error:', error);
      toast.error(error?.message || 'Failed to update watchlist');
    }
  };

  if (!currentMovie) return null;

  const handleDragEnd = (_event: any, info: any) => {
    const swipeThreshold = 50;
    if (info.offset.x > swipeThreshold) {
      goToPrev();
    } else if (info.offset.x < -swipeThreshold) {
      goToNext();
    }
  };

  return (
    <motion.div
      className="relative min-h-[420px] sm:min-h-[500px] lg:h-[78vh] lg:min-h-[560px] w-full overflow-hidden touch-pan-y flex flex-col justify-end"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      drag="x"
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.08}
      onDragEnd={handleDragEnd}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={currentMovie.id}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
          className="absolute inset-0"
        >
          <div
            className="absolute inset-0 bg-cover bg-[center_20%] sm:bg-center bg-no-repeat"
            style={{
              backgroundImage: `url(${getBackdropUrl(currentMovie.backdrop_path)})`,
            }}
          />
          {/* Mobile: keep top half completely clear, fade softly behind lower text */}
          <div
            className="absolute inset-0 sm:hidden"
            style={{
              background:
                'linear-gradient(to top, hsl(var(--background)) 0%, hsl(var(--background) / 0.94) 26%, hsl(var(--background) / 0.78) 40%, hsl(var(--background) / 0.25) 52%, transparent 64%)',
            }}
          />
          {/* Desktop: lighter left & bottom fades so the backdrop stays vivid */}
          <div className="absolute inset-0 hidden sm:block bg-gradient-to-r from-background/90 via-background/40 via-35% to-transparent to-65%" />
          <div className="absolute inset-0 hidden sm:block bg-gradient-to-t from-background/95 via-background/20 via-30% to-transparent to-60%" />
        </motion.div>
      </AnimatePresence>

      <button
        onClick={goToPrev}
        aria-label="Previous featured title"
        className="absolute left-3 top-1/2 -translate-y-1/2 hidden sm:flex z-20 p-2.5 lg:p-3 bg-primary text-primary-foreground border-2 border-foreground shadow-[4px_4px_0px_hsl(var(--foreground))] transition-all duration-100 hover:shadow-none hover:translate-x-[4px] hover:translate-y-[calc(-50%+4px)]"
      >
        <ChevronLeft className="h-5 w-5 lg:h-6 lg:w-6" strokeWidth={3} />
      </button>
      <button
        onClick={goToNext}
        aria-label="Next featured title"
        className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:flex z-20 p-2.5 lg:p-3 bg-primary text-primary-foreground border-2 border-foreground shadow-[4px_4px_0px_hsl(var(--foreground))] transition-all duration-100 hover:shadow-none hover:translate-x-[4px] hover:translate-y-[calc(-50%+4px)]"
      >
        <ChevronRight className="h-5 w-5 lg:h-6 lg:w-6" strokeWidth={3} />
      </button>

      <div className="relative z-10 pt-44 pb-10 sm:pt-28 sm:pb-14 lg:pb-16">
        <div className="container mx-auto px-3 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentMovie.id}
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              className="max-w-2xl space-y-2 sm:space-y-3.5 lg:space-y-4 lg:max-w-3xl"
            >
              <h1 className="max-w-[20ch] sm:max-w-[16ch] text-[1.35rem] min-[400px]:text-[1.6rem] sm:text-4xl md:text-5xl lg:text-[3.5rem] xl:text-6xl font-black uppercase leading-[0.98] tracking-tighter text-foreground drop-shadow-[0_1px_8px_hsl(var(--background)/0.65)]">
                {title}
              </h1>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                {currentMovie.vote_average > 0 && (
                  <span className="bg-primary text-primary-foreground px-2 py-0.5 sm:px-2.5 sm:py-1 font-black text-[10px] sm:text-xs uppercase border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]">
                    SCORE {currentMovie.vote_average.toFixed(1)}
                  </span>
                )}
                {(currentMovie.release_date || currentMovie.first_air_date) && (
                  <span className="bg-secondary text-secondary-foreground px-2 py-0.5 sm:px-2.5 sm:py-1 font-black text-[10px] sm:text-xs uppercase border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]">
                    {currentMovie.release_date?.split('-')[0] || currentMovie.first_air_date?.split('-')[0]}
                  </span>
                )}
                <span className="bg-accent text-accent-foreground px-2 py-0.5 sm:px-2.5 sm:py-1 font-black text-[10px] sm:text-xs uppercase border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]">
                  {mediaType === 'movie' ? 'MOVIE' : 'TV SHOW'}
                </span>
              </div>

              <p className="max-w-xl text-[11px] min-[400px]:text-xs sm:text-sm lg:text-base font-medium leading-snug sm:leading-relaxed text-foreground/90 line-clamp-2 sm:line-clamp-3">
                {currentMovie.overview}
              </p>

              <div className="flex items-stretch gap-2 sm:gap-2.5 pt-0.5 sm:pt-1">
                <button
                  className="flex-1 sm:flex-none px-3 min-[400px]:px-4 sm:px-6 py-2 sm:py-2.5 bg-primary text-primary-foreground font-black text-[11px] sm:text-sm uppercase tracking-wide border-2 border-foreground shadow-[3px_3px_0px_hsl(var(--foreground))] sm:shadow-[4px_4px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[3px] hover:translate-y-[3px] transition-all duration-100 flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
                  onClick={() => navigate(`/${mediaType}/${currentMovie.id}`)}
                >
                  <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current" />
                  <span>PLAY NOW</span>
                </button>
                <button
                  className="flex-1 sm:flex-none px-3 min-[400px]:px-4 sm:px-6 py-2 sm:py-2.5 bg-background text-foreground font-black text-[11px] sm:text-sm uppercase tracking-wide border-2 border-foreground shadow-[3px_3px_0px_hsl(var(--foreground))] sm:shadow-[4px_4px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[3px] hover:translate-y-[3px] transition-all duration-100 flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap"
                  onClick={() => navigate(`/${mediaType}/${currentMovie.id}`)}
                >
                  <Info className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>INFO</span>
                </button>
                <button
                  className="flex-shrink-0 w-10 sm:w-11 p-2 sm:p-2.5 bg-accent text-accent-foreground border-2 border-foreground shadow-[3px_3px_0px_hsl(var(--foreground))] sm:shadow-[4px_4px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[3px] hover:translate-y-[3px] transition-all duration-100 flex items-center justify-center"
                  onClick={handleWatchLater}
                  aria-label={isInWatchLater ? 'Remove from watchlist' : 'Add to watchlist'}
                >
                  {isInWatchLater ? (
                    <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={3} />
                  ) : (
                    <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={3} />
                  )}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="absolute bottom-4 sm:bottom-6 left-0 right-0 z-20">
        <div className="flex items-center justify-center gap-2.5 sm:gap-3">
          {featuredMovies.map((movie, index) => (
            <button
              key={movie.id}
              onClick={() => goToSlide(index)}
              className={`relative transition-all duration-150 ${
                index === currentIndex
                  ? 'w-10 sm:w-12 h-2.5 sm:h-3 bg-primary border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]'
                  : 'w-2.5 sm:w-3 h-2.5 sm:h-3 bg-muted border-2 border-foreground hover:bg-accent'
              }`}
              aria-label={`Go to slide ${index + 1}`}
            >
              {index === currentIndex && (
                <div
                  className="absolute inset-0 bg-accent origin-left"
                  style={{ width: `${progress}%` }}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default HeroCarousel;
