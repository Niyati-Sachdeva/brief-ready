import React, { useState } from 'react';
import {
  CheckCircle2,
  LogIn,
  Moon,
  Save,
  Sparkles,
  Sun,
  User,
  UserRound,
} from 'lucide-react';
import { LENGTH_OPTIONS, TONE_MODES } from '../data/seedData';

export function SettingsView({
  user,
  isGuest = false,
  onOpenAuth,
  settings,
  onSaveSettings,
  darkMode,
  onToggleDarkMode,
  onReplaySplash,
  onToast,
}) {
  const [defaultTone, setDefaultTone] = useState(settings.defaultTone);
  const [defaultLength, setDefaultLength] = useState(settings.defaultLength);

  const handleSave = (e) => {
    e.preventDefault();
    onSaveSettings({
      defaultTone,
      defaultLength,
    });
    onToast?.('Preferences saved.', 'success');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--br-text)]">
          Settings
        </h1>
        <p className="text-sm text-[var(--br-text-secondary)] mt-0.5">
          Manage your account, default email draft preferences, and workspace theme.
        </p>
      </div>

      {/* Account Card */}
      <div className="rounded-[24px] p-5 sm:p-6 br-card flex flex-wrap items-center justify-between gap-4">
        {isGuest ? (
          <>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[var(--br-surface-soft)] text-[var(--br-primary)]">
                <UserRound className="w-6 h-6" />
              </div>
              <div>
                <p className="font-display text-base font-bold text-[var(--br-text)]">
                  Guest Session
                </p>
                <p className="text-xs text-[var(--br-text-muted)] mt-0.5">
                  Temporary workspace · History is not saved
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth?.('signup')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold br-btn-primary cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In / Create Account
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[var(--br-primary)] text-[#fffaf4] dark:text-[#211913] text-lg font-bold">
                {(user?.username || user?.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-display text-base font-bold text-[var(--br-text)]">
                    {user?.username || user?.name || 'Freelance Developer'}
                  </p>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--br-confirmed-bg)] text-[var(--br-confirmed-text)] border border-[var(--br-confirmed-border)]">
                    <CheckCircle2 className="w-3 h-3" /> Signed In
                  </span>
                </div>
                <p className="text-xs text-[var(--br-text-muted)] mt-0.5">{user?.email}</p>
              </div>
            </div>
            <User className="w-5 h-5 text-[var(--br-text-muted)] hidden sm:block" />
          </>
        )}
      </div>

      {/* Email Draft Defaults */}
      <form onSubmit={handleSave} className="rounded-[24px] p-5 sm:p-6 br-card space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-[var(--br-text)]">
            Email Draft Preferences
          </h2>
          <p className="text-xs text-[var(--br-text-muted)] mt-0.5">
            Choose the default tone and length used when generating client replies.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--br-text-secondary)] mb-2">
              Default Email Tone
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TONE_MODES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDefaultTone(t.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    defaultTone === t.id
                      ? 'br-btn-primary text-[#fffaf4]'
                      : 'br-btn-secondary'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--br-text-secondary)] mb-2">
              Default Email Length
            </label>
            <div className="flex flex-wrap gap-1.5">
              {LENGTH_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setDefaultLength(l.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    defaultLength === l.id
                      ? 'br-btn-primary text-[#fffaf4]'
                      : 'br-btn-secondary'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold br-btn-primary cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save Preferences
          </button>
        </div>
      </form>

      {/* Appearance & Intro */}
      <div className="rounded-[24px] p-5 sm:p-6 br-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--br-text)]">Theme</p>
            <p className="text-xs text-[var(--br-text-muted)]">
              Toggle between Warm Cream Light and Espresso Dark modes.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Warm Light' : 'Night Mode'}
          </button>
        </div>

        <div className="h-px bg-[var(--br-border)]" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-[var(--br-text)]">Intro Splash Screen</p>
            <p className="text-xs text-[var(--br-text-muted)]">
              Replay the BriefReady welcome splash screen anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onReplaySplash}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--br-primary)]" /> Replay Splash
          </button>
        </div>
      </div>
    </div>
  );
}
