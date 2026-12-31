import React from 'react';
import { ArrowRight, History, Lock, Plus, ShieldCheck } from 'lucide-react';

export function GuestHistoryGate({ mode = 'history', onOpenAuth, onNewBrief, remaining, max }) {
  const isSaved = mode === 'saved';

  return (
    <div className="max-w-2xl mx-auto py-10 animate-fade-up">
      <div className="rounded-[28px] p-8 sm:p-10 br-card-elevated text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-[var(--br-primary-soft)] text-[var(--br-primary)] border border-[var(--br-border)]">
          <Lock className="w-7 h-7" />
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[var(--br-unclear-bg)] text-[var(--br-unclear-text)] border border-[var(--br-unclear-border)] mb-3">
            Guest Mode · Temporary Session
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--br-text)]">
            {isSaved ? 'Saved Briefs require an account' : 'History is disabled in Guest Mode'}
          </h1>
          <p className="mt-2.5 text-sm text-[var(--br-text-secondary)] max-w-md mx-auto leading-relaxed">
            In Guest Mode, analyses are forgotten when you leave or start a new session — nothing is saved to the database or browser storage. Sign in to keep persistent project history and unlock unlimited analyses.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left max-w-md mx-auto pt-1">
          <div className="rounded-2xl p-3.5 bg-[var(--br-bg-elevated)] border border-[var(--br-border)] flex items-start gap-2.5">
            <History className="w-4 h-4 text-[var(--br-primary)] shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-[var(--br-text)]">Persistent History</p>
              <p className="text-[var(--br-text-muted)] mt-0.5">Revisit any past client brief anytime.</p>
            </div>
          </div>
          <div className="rounded-2xl p-3.5 bg-[var(--br-bg-elevated)] border border-[var(--br-border)] flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[var(--br-confirmed-badge)] shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-[var(--br-text)]">No Guest Limits</p>
              <p className="text-[var(--br-text-muted)] mt-0.5">
                Currently {remaining}/{max} guest analyses left.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold br-btn-primary cursor-pointer"
          >
            Sign In <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold br-btn-secondary cursor-pointer"
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={onNewBrief}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold text-[var(--br-text-muted)] hover:text-[var(--br-primary)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Continue Analyzing as Guest
          </button>
        </div>
      </div>
    </div>
  );
}
