import React from 'react';
import {
  BookmarkCheck,
  Clock,
  FileText,
  Home,
  Lock,
  LogIn,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { BriefReadyLogo } from './Logo';

export function Sidebar({
  activeView,
  onNavigate,
  briefs,
  activeBriefId,
  onSelectBrief,
  onDeleteBrief,
  user,
  isGuest = false,
  guestRemaining = 0,
  guestMax = 5,
  onOpenAuth,
  onLogout,
  mobileOpen,
  onCloseMobile,
}) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home, locked: false },
    { id: 'new', label: 'New Brief', icon: Plus, locked: false },
    { id: 'history', label: 'History', icon: Clock, locked: isGuest },
    { id: 'saved', label: 'Saved Briefs', icon: BookmarkCheck, locked: isGuest },
    { id: 'settings', label: 'Settings', icon: Settings, locked: false },
  ];

  const recentBriefs = briefs.slice(0, 5);
  const displayName = user?.username || user?.name || 'Developer';

  const sidebarContent = (
    <aside className="flex flex-col h-full w-64 bg-[var(--br-sidebar)] border-r border-[var(--br-border)] select-none">
      {/* Brand header */}
      <div className="px-5 pt-5 pb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            onCloseMobile?.();
          }}
          className="cursor-pointer"
        >
          <BriefReadyLogo size="sm" />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[var(--br-text-muted)] hover:bg-[var(--br-surface-soft)] cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav className="px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile?.();
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition cursor-pointer ${
                isActive
                  ? 'br-btn-primary text-[#fffaf4]'
                  : 'text-[var(--br-text-secondary)] hover:bg-[var(--br-surface-soft)] hover:text-[var(--br-text)]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.locked && (
                <Lock className="w-3.5 h-3.5 opacity-55 shrink-0" aria-label="Requires sign in" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Middle Section: Recent Briefs (logged in) OR Guest Notice (guest) */}
      <div className="mt-6 px-3 flex-1 overflow-y-auto min-h-0">
        {isGuest ? (
          <div className="rounded-2xl p-3.5 bg-[var(--br-bg-elevated)] border border-[var(--br-border)] space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)]">
              <span>Guest Session</span>
              <span className="text-[var(--br-primary)]">
                {guestRemaining}/{guestMax} left
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--br-surface-soft)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(0, Math.min(100, (guestRemaining / guestMax) * 100))}%`,
                  background: 'var(--br-primary)',
                }}
              />
            </div>
            <p className="text-[11px] text-[var(--br-text-secondary)] leading-relaxed">
              Temporary mode — history is not saved and AI forgets everything once you leave.
            </p>
            <button
              type="button"
              onClick={() => {
                onOpenAuth?.('signup');
                onCloseMobile?.();
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold br-btn-secondary cursor-pointer"
            >
              <LogIn className="w-3 h-3" /> Sign In to Save History
            </button>
          </div>
        ) : (
          <>
            <div className="px-2.5 mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)]">
                Recent Briefs
              </span>
              <span className="text-[11px] font-medium text-[var(--br-text-muted)]">
                {briefs.length}
              </span>
            </div>

            {recentBriefs.length === 0 ? (
              <p className="px-2.5 text-xs text-[var(--br-text-muted)] italic">
                No briefs yet — paste a request to begin.
              </p>
            ) : (
              <div className="space-y-1">
                {recentBriefs.map((brief) => {
                  const selected = activeView === 'workspace' && activeBriefId === brief.id;
                  return (
                    <div
                      key={brief.id}
                      className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 transition ${
                        selected
                          ? 'bg-[var(--br-primary-soft)] text-[var(--br-primary)]'
                          : 'text-[var(--br-text-secondary)] hover:bg-[var(--br-surface-soft)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBrief(brief.id);
                          onCloseMobile?.();
                        }}
                        className="flex-1 flex items-center gap-2 min-w-0 text-left cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        <span className="text-xs font-medium truncate">{brief.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteBrief(brief.id);
                        }}
                        title="Delete brief"
                        aria-label={`Delete ${brief.title}`}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-[var(--br-text-muted)] hover:text-[var(--br-missing-badge)] hover:bg-[var(--br-missing-bg)] transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom tagline card + User / Guest footer */}
      <div className="p-3 space-y-3">
        <div
          className="rounded-2xl p-4 relative overflow-hidden border border-[var(--br-border)]"
          style={{
            background:
              'linear-gradient(145deg, var(--br-surface-soft) 0%, var(--br-primary-soft) 100%)',
          }}
        >
          <Sparkles className="w-4 h-4 text-[var(--br-primary)] mb-1.5" />
          <p className="font-display text-sm font-bold text-[var(--br-text)] leading-snug">
            Build Smarter.
            <br />
            Clarify Better.
          </p>
          <p className="text-[11px] text-[var(--br-text-secondary)] mt-1">
            Zero-assumption scoping powered by Gemini.
          </p>
        </div>

        {isGuest ? (
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-[var(--br-surface)] border border-[var(--br-border)]">
            <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--br-surface-soft)] text-[var(--br-primary)] shrink-0">
              <UserRound className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[var(--br-text)] truncate">Guest User</p>
              <p className="text-[10px] text-[var(--br-text-muted)] truncate">Not saved</p>
            </div>
            <button
              type="button"
              onClick={() => {
                onOpenAuth?.('login');
                onCloseMobile?.();
              }}
              title="Sign in"
              aria-label="Sign in"
              className="px-2.5 py-1 rounded-full text-[11px] font-bold br-btn-primary cursor-pointer"
            >
              Sign In
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 px-2 py-1.5 rounded-2xl bg-[var(--br-surface)] border border-[var(--br-border)]">
            <div className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--br-primary)] text-[#fffaf4] dark:text-[#211913] text-xs font-bold shrink-0">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[var(--br-text)] truncate">{displayName}</p>
              <p className="text-[10px] text-[var(--br-text-muted)] truncate">
                {user?.email || 'workspace@briefready.app'}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg text-[var(--br-text-muted)] hover:text-[var(--br-missing-badge)] hover:bg-[var(--br-surface-soft)] transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop rail */}
      <div className="hidden lg:block shrink-0 h-full">{sidebarContent}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1e0e06]/55 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-2xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
