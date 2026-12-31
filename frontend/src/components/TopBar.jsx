import React from 'react';
import { Bell, LogIn, Menu, Moon, Search, Sparkles, Sun } from 'lucide-react';

export function TopBar({
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  darkMode,
  onToggleDarkMode,
  user,
  isGuest = false,
  guestRemaining = 0,
  guestMax = 5,
  onOpenAuth,
  onReplaySplash,
  onToast,
}) {
  const displayName = user?.username || user?.name || 'P';

  return (
    <header className="sticky top-0 z-20 px-4 sm:px-6 lg:px-8 py-3.5 bg-[var(--br-bg)]/90 backdrop-blur-md border-b border-[var(--br-border)]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl br-card text-[var(--br-text)] cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {!isGuest ? (
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--br-text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search briefs, clients, or requirements..."
                className="w-full rounded-full pl-10 pr-4 py-2 text-sm br-input bg-[var(--br-surface)]"
              />
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[var(--br-unclear-bg)] text-[var(--br-unclear-text)] border border-[var(--br-unclear-border)]">
              <span className="w-2 h-2 rounded-full bg-[var(--br-unclear-badge)]" />
              <span>
                Guest Mode · {guestRemaining}/{guestMax} analyses left
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReplaySplash}
            title="Replay splash screen"
            aria-label="Replay splash screen"
            className="hidden sm:inline-flex p-2 rounded-full br-card text-[var(--br-text-secondary)] hover:text-[var(--br-primary)] transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
          </button>

          {!isGuest && (
            <button
              type="button"
              onClick={() =>
                onToast?.('Your saved briefs are synced and ready for review.', 'info')
              }
              aria-label="Notifications"
              className="relative p-2 rounded-full br-card text-[var(--br-text-secondary)] hover:text-[var(--br-primary)] transition cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--br-primary)]" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Switch to warm light theme' : 'Switch to night theme'}
            aria-label="Toggle theme"
            className="p-2 rounded-full br-card text-[var(--br-text-secondary)] hover:text-[var(--br-primary)] transition cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {isGuest ? (
            <button
              type="button"
              onClick={() => onOpenAuth?.('login')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold br-btn-primary cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </button>
          ) : (
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--br-primary)] text-[#fffaf4] dark:text-[#211913] text-sm font-bold shadow-sm select-none"
              title={displayName}
            >
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
