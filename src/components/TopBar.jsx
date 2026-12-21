import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, User, LogOut, Sun, Moon, Music2 } from 'lucide-react';
import { getSuggestions } from '../services/YouTubeService';

export default function TopBar({
  searchQuery,
  onSearchSubmit,
  onQueryChange,
  onNavigateHome,
  backendStatus,
  user,
  onOpenAuthModal,
  onLogout,
  theme,
  onToggleTheme,
}) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef(null);

  const suggestions = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return getSuggestions(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setShowSuggestions(false);
    onSearchSubmit(searchQuery);
  };

  return (
    <header className="h-16 glass-panel border-x-0 border-t-0 px-4 md:px-8 flex items-center justify-between gap-3 sticky top-0 z-30">
      {/* Mobile Brand Icon */}
      <button
        onClick={onNavigateHome}
        className="md:hidden w-8 h-8 rounded-xl bg-gradient-to-br from-[#FA233B] to-[#FB5C74] flex items-center justify-center shrink-0 shadow-md shadow-[#FA233B]/25 cursor-pointer"
        title="Home"
      >
        <Music2 className="w-4 h-4 text-white" />
      </button>

      {/* Search Bar */}
      <div ref={wrapperRef} className="relative flex-1 max-w-xl">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <Search className="w-4 h-4 text-[var(--text-primary)]/70 absolute left-4 pointer-events-none z-10" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => {
              onQueryChange(e.target.value);
              setShowSuggestions(true);
            }}
            placeholder="Search songs, artists, albums, languages..."
            className="w-full glass-elevated text-[var(--text-primary)] placeholder-[var(--text-secondary)] text-sm rounded-2xl py-2.5 pl-11 pr-10 focus:outline-none focus:ring-2 focus:ring-[#FA233B]/50 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="absolute right-3 p-1 rounded-full hover:bg-white/10 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Live Query Suggestions */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 mt-2 glass-elevated rounded-2xl shadow-2xl overflow-hidden z-50">
            {suggestions.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onQueryChange(item);
                  setShowSuggestions(false);
                  onSearchSubmit(item);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left text-[var(--text-primary)] hover:bg-[#FA233B]/10 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 text-[#FA233B] shrink-0" />
                <span className="truncate">{item}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right Controls: Theme Toggle, Config Alert (if missing), Auth */}
      <div className="flex items-center gap-2.5 shrink-0">
        {!backendStatus?.configured && (
          <span
            className="hidden sm:inline-flex items-center text-xs px-2.5 py-1 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-400"
            title="Add YOUTUBE_API_KEY in .env on backend"
          >
            API Key Required
          </span>
        )}

        <button
          onClick={onToggleTheme}
          className="w-9 h-9 rounded-xl glass-elevated flex items-center justify-center text-[var(--text-primary)] hover:scale-105 transition-transform cursor-pointer"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
        </button>

        {user ? (
          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-xs font-medium text-[var(--text-secondary)] max-w-[140px] truncate">
              {user.displayName || user.email}
            </span>
            <button
              onClick={onLogout}
              className="w-9 h-9 rounded-xl glass-elevated flex items-center justify-center text-[var(--text-primary)] hover:text-[#FA233B] transition-colors cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuthModal}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#FA233B] to-[#FB5C74] text-white text-xs font-semibold shadow-md shadow-[#FA233B]/25 hover:opacity-95 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <User className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
}
