import React from 'react';
import {
  Home,
  LayoutGrid,
  Library,
  Search,
  Plus,
  ListMusic,
  PanelLeftClose,
  PanelLeftOpen,
  Music2,
} from 'lucide-react';

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  activeView,
  onNavigate,
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  onOpenNewPlaylist,
  hasCurrentTrack,
}) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'browse', label: 'Browse', icon: LayoutGrid },
    { id: 'library', label: 'Library', icon: Library },
    { id: 'search', label: 'Search', icon: Search },
  ];

  return (
    <aside
      className={`hidden md:flex flex-col glass-panel border-y-0 border-l-0 transition-all duration-300 shrink-0 z-20 ${
        collapsed ? 'w-[76px]' : 'w-64'
      }`}
    >
      {/* Top Wordmark & Collapse */}
      <div className="h-16 flex items-center justify-between px-4 shrink-0">
        {!collapsed && (
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FA233B] to-[#FB5C74] flex items-center justify-center shadow-lg shadow-[#FA233B]/25 group-hover:scale-105 transition-transform">
              <Music2 className="w-4 h-4 text-white" />
            </span>
            <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
              Music
            </span>
          </button>
        )}
        <button
          onClick={onToggleCollapse}
          className={`p-2 rounded-xl hover:bg-white/25 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer ${
            collapsed ? 'mx-auto' : ''
          }`}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="px-3 space-y-1">
        {!collapsed && (
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Discover
          </p>
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeView === item.id ||
            (item.id === 'browse' && activeView === 'explore');
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#FA233B]/15 text-[#FA233B] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:bg-white/10 hover:text-[var(--text-primary)]'
              } ${collapsed ? 'justify-center px-0' : ''}`}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="w-5 h-5 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="my-4 mx-4 border-t border-[var(--border-subtle)]" />

      {/* New Playlist Button */}
      <div className="px-3 mb-3">
        <button
          onClick={onOpenNewPlaylist}
          className={`w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#FA233B] hover:bg-[#e11d34] text-white text-sm font-semibold shadow-md shadow-[#FA233B]/20 transition-all cursor-pointer ${
            collapsed ? 'px-0' : ''
          }`}
          title="New Playlist"
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!collapsed && <span>New Playlist</span>}
        </button>
      </div>

      {/* User Playlists */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Playlists
          </p>
          {playlists.map((pl) => {
            const isSelected = activeView === 'playlist' && selectedPlaylistId === pl.id;
            return (
              <button
                key={pl.id}
                onClick={() => onSelectPlaylist(pl.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#FA233B]/15 text-[#FA233B]'
                    : 'text-[var(--text-secondary)] hover:bg-white/10 hover:text-[var(--text-primary)]'
                }`}
              >
                <ListMusic className="w-4 h-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{pl.name}</p>
                  <p className="text-[11px] opacity-75 truncate">
                    {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Docked Official YouTube Player (when expanded on desktop) + Attribution */}
      {!collapsed && (
        <div className="px-3 pb-3 pt-2 border-t border-[var(--border-muted)] space-y-2">
          {hasCurrentTrack && (
            <div
              data-yt-slot="sidebar"
              className="w-full aspect-video rounded-xl overflow-hidden shadow-md ring-1 ring-black/10"
            />
          )}
          <div className="px-1 text-[11px] text-[var(--text-secondary)]">
            Powered by YouTube
          </div>
        </div>
      )}
    </aside>
  );
}
