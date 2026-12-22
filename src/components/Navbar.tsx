import { Search, Bookmark, Menu, X, Home, Film, Tv, TrendingUp, User, Star, Loader2, ArrowRight } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useNavigate, useLocation } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';
import { toast } from 'sonner';
import { tmdb, getImageUrl } from '@/lib/tmdb';
import { getGenreNames, getMediaScore, getMediaTitle, getMediaYear, isPlayableMedia, useGenreMaps } from '@/lib/media';
import { MediaType, Movie } from '@/types/movie';
import { motion, AnimatePresence } from 'framer-motion';

interface NavbarProps {
  onSearch: (query: string) => void;
}

type SuggestionItem = Movie & { media_type: MediaType };

const navItems = [
  { label: 'HOME', path: '/', query: '', icon: Home },
  { label: 'MOVIES', path: '/', query: 'type=movie', icon: Film },
  { label: 'TV', path: '/', query: 'type=tv', icon: Tv },
  { label: 'HOT', path: '/', query: 'filter=popular', icon: TrendingUp },
];

export const Navbar = ({ onSearch }: NavbarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const genreMaps = useGenreMaps();
  const [user, setUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close overlays and keep search input in sync when navigating to /search
  useEffect(() => {
    setMenuOpen(false);
    setShowSearch(false);
    setShowSuggestions(false);
    setShowProfileMenu(false);

    if (location.pathname === '/search') {
      const params = new URLSearchParams(location.search);
      const q = params.get('q') || '';
      setSearchQuery(q);
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (showSearch) {
      const timer = setTimeout(() => mobileInputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [showSearch]);

  useEffect(() => {
    const getUser = async () => {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.user) setUser(data.session.user);
    };
    getUser();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => listener?.subscription.unsubscribe();
  }, []);

  const handleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setShowProfileMenu(false);
    toast.success('Logged out successfully');
  };

  const submitSearch = (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    setShowSuggestions(false);
    setShowSearch(false);
    setMenuOpen(false);
    onSearch(trimmed);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    submitSearch(searchQuery);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSuggestions([]);
    setShowSuggestions(false);
    setSearchError(false);
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsSearching(false);
      setSearchError(false);
      return;
    }

    let cancelled = false;

    const fetchSuggestions = async () => {
      setIsSearching(true);
      setSearchError(false);
      try {
        const data = await tmdb.searchMulti(trimmed, 1);
        if (cancelled) return;

        const results: SuggestionItem[] = (data?.results || [])
          .filter(isPlayableMedia)
          .slice(0, 7);

        setSuggestions(results);
      } catch (error) {
        if (cancelled) return;
        console.error('Error fetching suggestions:', error);
        setSuggestions([]);
        setSearchError(true);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    };

    const delay = setTimeout(fetchSuggestions, 280);
    return () => {
      cancelled = true;
      clearTimeout(delay);
    };
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
        setShowSearch(false);
        setMenuOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSuggestions(false);
        setShowSearch(false);
        setMenuOpen(false);
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const isNavItemActive = (item: (typeof navItems)[number]) =>
    item.query
      ? location.search.includes(item.query)
      : location.pathname === '/' && !location.search;

  const trimmedQuery = searchQuery.trim();
  const shouldShowDropdown = (showSuggestions || showSearch) && trimmedQuery.length >= 2;

  const renderSuggestionsContent = (mobile = false) => {
    if (isSearching && suggestions.length === 0) {
      return (
        <div className="flex items-center justify-center gap-2 px-4 py-5 text-xs font-black uppercase text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Searching movies &amp; TV...</span>
        </div>
      );
    }

    if (searchError) {
      return (
        <div className="px-4 py-5 text-center text-xs font-bold uppercase text-destructive">
          Could not load suggestions. Press enter to retry.
        </div>
      );
    }

    if (suggestions.length === 0) {
      return (
        <div className="px-4 py-5 text-center text-xs font-bold uppercase text-muted-foreground">
          No movies or TV shows found for &ldquo;{trimmedQuery}&rdquo;
        </div>
      );
    }

    return (
      <>
        <div className={`${mobile ? 'max-h-[55vh]' : 'max-h-[65vh]'} overflow-y-auto divide-y-2 divide-border/20`}>
          {suggestions.map((item) => {
            const title = getMediaTitle(item);
            const year = getMediaYear(item);
            const score = getMediaScore(item.vote_average);
            const genreLabel = getGenreNames(item.genre_ids, item.media_type, genreMaps, 1)[0];
            const isTv = item.media_type === 'tv';

            return (
              <button
                type="button"
                key={`${mobile ? 'mobile' : 'desktop'}-${item.media_type}-${item.id}`}
                className="w-full text-left px-3 py-2.5 flex items-center gap-3 bg-card text-card-foreground hover:bg-muted transition-colors duration-100"
                onClick={() => {
                  setShowSuggestions(false);
                  setShowSearch(false);
                  navigate(`/${item.media_type}/${item.id}`);
                }}
              >
                <img
                  src={getImageUrl(item.poster_path, 'w92')}
                  alt={title}
                  loading="lazy"
                  className="h-14 w-10 flex-shrink-0 object-cover border-2 border-foreground bg-muted"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <span className="text-xs sm:text-sm font-black uppercase leading-tight line-clamp-1 block">
                    {title}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-black uppercase border border-foreground leading-none ${
                        isTv
                          ? 'bg-secondary text-secondary-foreground'
                          : 'bg-accent text-accent-foreground'
                      }`}
                    >
                      {isTv ? <Tv className="h-2.5 w-2.5" strokeWidth={2.5} /> : <Film className="h-2.5 w-2.5" strokeWidth={2.5} />}
                      {isTv ? 'TV SHOW' : 'MOVIE'}
                    </span>
                    {year && (
                      <span className="px-1.5 py-0.5 text-[10px] font-black bg-muted text-foreground border border-foreground leading-none">
                        {year}
                      </span>
                    )}
                    {genreLabel && !mobile && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-background text-muted-foreground border border-foreground/40 leading-none truncate max-w-[110px]">
                        {genreLabel}
                      </span>
                    )}
                  </div>
                </div>
                {score > 0 && (
                  <div className="flex-shrink-0 inline-flex items-center gap-1 bg-primary text-primary-foreground px-1.5 py-1 text-[10px] sm:text-xs font-black border-2 border-foreground leading-none">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    {score.toFixed(1)}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => submitSearch(trimmedQuery)}
          className="w-full px-3 py-2.5 flex items-center justify-center gap-2 bg-primary text-primary-foreground text-xs font-black uppercase border-t-3 border-foreground hover:bg-primary/90 transition-colors"
        >
          <span className="truncate">See all results for &ldquo;{trimmedQuery}&rdquo;</span>
          <ArrowRight className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={3} />
        </button>
      </>
    );
  };

  return (
    <nav
      ref={navRef}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-150 ${
        isScrolled || showSearch || menuOpen
          ? 'bg-background border-b-3 border-foreground shadow-[0_4px_0px_hsl(var(--foreground))]'
          : 'bg-background/95 backdrop-blur-sm border-b-2 border-transparent'
      }`}
    >
      <div className="container mx-auto px-3 sm:px-4 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-2 sm:gap-3">
          {/* Brand */}
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 sm:gap-2.5 group flex-shrink-0"
            aria-label="CineQuest Home"
          >
            <div className="bg-primary p-1.5 sm:p-2 border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] group-hover:shadow-none group-hover:translate-x-[2px] group-hover:translate-y-[2px] transition-all duration-100">
              <span className="font-black text-primary-foreground text-sm sm:text-base leading-none block">CQ</span>
            </div>
            <div className="hidden min-[360px]:block text-left">
              <span className="hidden lg:block text-[0.6rem] font-bold uppercase tracking-[0.28em] text-muted-foreground leading-none mb-0.5">
                STREAM LOUD
              </span>
              <span className="text-sm sm:text-base xl:text-lg font-black uppercase tracking-tight leading-none block">
                CINE<span className="text-primary">QUEST</span>
              </span>
            </div>
          </button>

          {/* Desktop Nav Links */}
          <div className="hidden xl:flex items-center gap-1.5 flex-shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = isNavItemActive(item);

              return (
                <button
                  key={item.label}
                  onClick={() => navigate(item.query ? `${item.path}?${item.query}` : item.path)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-black uppercase tracking-wide transition-all duration-100 border-2 ${
                    isActive
                      ? 'bg-primary text-primary-foreground border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]'
                      : 'bg-transparent border-transparent hover:bg-muted hover:border-foreground'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.5} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right Controls */}
          <div className="flex flex-1 items-center justify-end gap-2 md:gap-3 min-w-0">
            {/* Desktop Search */}
            <div className="relative hidden md:block md:flex-1 md:max-w-[19rem] lg:max-w-[23rem] xl:max-w-[26rem]">
              <form onSubmit={handleSearch} className="flex items-center relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" strokeWidth={2.5} />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="SEARCH MOVIES & TV..."
                  aria-label="Search movies and TV shows"
                  className="w-full pl-9 pr-9 py-2 bg-background border-3 border-foreground text-xs sm:text-sm font-bold uppercase placeholder:text-muted-foreground focus:outline-none focus:shadow-[4px_4px_0px_hsl(var(--primary))] transition-all duration-100"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="h-3.5 w-3.5" strokeWidth={3} />
                  </button>
                )}
              </form>

              <AnimatePresence>
                {showSuggestions && shouldShowDropdown && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.14 }}
                    className="absolute top-[calc(100%+0.5rem)] right-0 w-full min-w-[22rem] bg-card border-3 border-foreground shadow-[5px_5px_0px_hsl(var(--foreground))] overflow-hidden z-50"
                  >
                    {renderSuggestionsContent(false)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setShowProfileMenu(false);
                setShowSearch((current) => {
                  const next = !current;
                  if (next && searchQuery.trim().length >= 2) setShowSuggestions(true);
                  return next;
                });
              }}
              className={`md:hidden h-9 w-9 flex items-center justify-center border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition-all duration-100 ${
                showSearch ? 'bg-accent text-accent-foreground' : 'bg-secondary text-secondary-foreground'
              }`}
              aria-label={showSearch ? 'Close search' : 'Open search'}
              aria-expanded={showSearch}
            >
              {showSearch ? <X className="h-4 w-4" strokeWidth={2.5} /> : <Search className="h-4 w-4" strokeWidth={2.5} />}
            </button>

            <button
              onClick={() => navigate('/watch-later')}
              className="hidden md:flex items-center gap-2 px-2.5 lg:px-3 py-2 bg-secondary text-secondary-foreground text-xs font-black uppercase border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition-all duration-100 flex-shrink-0"
            >
              <Bookmark className="h-4 w-4" strokeWidth={2.5} />
              <span className="hidden xl:inline">MY LIST</span>
            </button>

            <div className="hidden md:block flex-shrink-0">
              <ThemeToggle />
            </div>

            {user ? (
              <div className="relative flex-shrink-0" ref={profileRef}>
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="p-0.5 border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition-all duration-100 overflow-hidden"
                  aria-label="Open profile menu"
                >
                  {user.user_metadata?.avatar_url ? (
                    <img
                      src={user.user_metadata.avatar_url}
                      alt="Profile"
                      className="w-8 h-8 object-cover block"
                    />
                  ) : (
                    <div className="w-8 h-8 bg-primary flex items-center justify-center">
                      <User className="h-4 w-4 text-primary-foreground" strokeWidth={2.5} />
                    </div>
                  )}
                </button>

                <AnimatePresence>
                  {showProfileMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-12 w-48 sm:w-56 bg-card border-3 border-foreground shadow-[4px_4px_0px_hsl(var(--foreground))] overflow-hidden z-50"
                    >
                      <div className="p-3 border-b-2 border-foreground bg-muted">
                        <p className="font-black text-xs sm:text-sm uppercase truncate">
                          {user.user_metadata?.full_name || user.email?.split('@')[0]}
                        </p>
                      </div>
                      <div className="p-2">
                        <button
                          onClick={() => {
                            navigate('/watch-later');
                            setShowProfileMenu(false);
                          }}
                          className="w-full flex items-center gap-2 px-2 py-2 text-xs font-black uppercase hover:bg-primary hover:text-primary-foreground transition-all duration-100"
                        >
                          <Bookmark className="h-3 w-3" strokeWidth={2.5} />
                          MY LIST
                        </button>
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2 px-2 py-2 text-xs font-black uppercase text-destructive hover:bg-destructive hover:text-destructive-foreground transition-all duration-100"
                        >
                          <X className="h-3 w-3" strokeWidth={2.5} />
                          SIGN OUT
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <button
                onClick={handleLogin}
                className="hidden lg:flex px-3 xl:px-4 py-2 bg-primary text-primary-foreground text-xs font-black uppercase border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition-all duration-100 flex-shrink-0"
              >
                SIGN IN
              </button>
            )}

            <button
              className="xl:hidden h-9 w-9 flex items-center justify-center bg-primary text-primary-foreground border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] hover:shadow-none hover:translate-x-[2px] hover:translate-y-[2px] transition-all duration-100 flex-shrink-0"
              onClick={() => {
                setShowSearch(false);
                setShowSuggestions(false);
                setMenuOpen((current) => !current);
              }}
              aria-label="Toggle menu"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-4 w-4" strokeWidth={2.5} /> : <Menu className="h-4 w-4" strokeWidth={2.5} />}
            </button>
          </div>
        </div>
      </div>

      {/* Full-Width Mobile Search Drawer */}
      <AnimatePresence>
        {showSearch && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16 }}
            className="md:hidden bg-card border-t-3 border-foreground overflow-hidden"
          >
            <div className="px-3 py-3 space-y-2.5">
              <form onSubmit={handleSearch} className="flex items-stretch gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4 pointer-events-none" strokeWidth={2.5} />
                  <input
                    ref={mobileInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowSuggestions(true);
                    }}
                    placeholder="Search movies & TV shows..."
                    aria-label="Search movies and TV shows"
                    className="w-full h-11 pl-9 pr-9 bg-background border-3 border-foreground text-base font-bold placeholder:text-muted-foreground focus:outline-none focus:shadow-[3px_3px_0px_hsl(var(--primary))] transition-all duration-100"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" strokeWidth={3} />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!trimmedQuery}
                  className="px-4 h-11 bg-primary text-primary-foreground text-xs font-black uppercase border-3 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] disabled:opacity-50 flex-shrink-0"
                >
                  GO
                </button>
              </form>

              {shouldShowDropdown && (
                <div className="overflow-hidden border-3 border-foreground shadow-[3px_3px_0px_hsl(var(--foreground))] bg-card">
                  {renderSuggestionsContent(true)}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile / Tablet Navigation Menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
            className="xl:hidden bg-background border-t-3 border-foreground overflow-hidden"
          >
            <div className="container mx-auto px-3 sm:px-4 py-3 space-y-2 max-h-[calc(100dvh-4rem)] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = isNavItemActive(item);
                  return (
                    <button
                      key={item.label}
                      onClick={() => {
                        navigate(item.query ? `${item.path}?${item.query}` : item.path);
                        setMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-center gap-2 px-3 py-3 text-xs sm:text-sm font-black uppercase border-2 border-foreground transition-all duration-100 ${
                        isActive
                          ? 'bg-primary text-primary-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]'
                          : 'bg-card text-foreground hover:bg-muted'
                      }`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2.5} />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="border-t-2 border-foreground pt-3 mt-3 space-y-2">
                <button
                  onClick={() => {
                    navigate('/watch-later');
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2.5 px-3 py-3 text-sm font-black uppercase bg-secondary text-secondary-foreground border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]"
                >
                  <Bookmark className="h-4 w-4" strokeWidth={2.5} />
                  MY LIST
                </button>
                <div className="flex gap-2">
                  <ThemeToggle />
                  {user ? (
                    <button
                      onClick={handleLogout}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-black uppercase text-destructive border-2 border-foreground hover:bg-destructive hover:text-destructive-foreground transition-all duration-100"
                    >
                      <X className="h-4 w-4" strokeWidth={2.5} />
                      SIGN OUT
                    </button>
                  ) : (
                    <button
                      onClick={handleLogin}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-black uppercase bg-primary text-primary-foreground border-2 border-foreground shadow-[2px_2px_0px_hsl(var(--foreground))]"
                    >
                      <User className="h-4 w-4" strokeWidth={2.5} />
                      SIGN IN
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
