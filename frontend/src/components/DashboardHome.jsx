import React, { useRef } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ClipboardPaste,
  FileText,
  HelpCircle,
  Lightbulb,
  Lock,
  LogIn,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import { HeroClipboardIllustration } from './WaveBackdrop';
import { SAMPLE_REQUESTS } from '../data/seedData';
import { getBriefCounts } from '../services/mockEngine';

function formatRelativeDate(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 2) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return '1 day ago';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function DashboardHome({
  briefs,
  isGuest = false,
  guestRemaining = 0,
  guestMax = 5,
  onOpenAuth,
  onNavigate,
  onSelectBrief,
  onLoadSample,
  onUploadFileText,
}) {
  const fileRef = useRef(null);
  const featuredBrief = briefs[0] || null;
  const featuredCounts = featuredBrief ? getBriefCounts(featuredBrief) : { confirmed: 0, unclear: 0, missing: 0 };

  const totals = briefs.reduce(
    (acc, b) => {
      const c = getBriefCounts(b);
      acc.confirmed += c.confirmed;
      acc.unclear += c.unclear;
      acc.missing += c.missing;
      return acc;
    },
    { confirmed: 0, unclear: 0, missing: 0 }
  );

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUploadFileText(String(reader.result || ''), file.name.replace(/\.[^.]+$/, ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Row 1: Hero Banner + Quick Actions (matching reference 2) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div
          className="xl:col-span-8 rounded-[26px] p-6 sm:p-8 relative overflow-hidden border border-[var(--br-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
          style={{
            background:
              'linear-gradient(125deg, var(--br-surface) 0%, var(--br-primary-soft) 100%)',
          }}
        >
          {/* Decorative organic wave */}
          <svg
            viewBox="0 0 600 220"
            className="pointer-events-none absolute -bottom-2 right-0 w-3/4 h-full opacity-55 dark:opacity-35"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M120,220 C240,120 350,200 450,90 C520,15 565,55 600,30 L600,220 Z"
              fill="currentColor"
              className="text-[#c5793d]/25 dark:text-[#d4b692]/25"
            />
            <path
              d="M240,220 C350,150 430,210 530,130 C560,105 585,110 600,98 L600,220 Z"
              fill="currentColor"
              className="text-[#934a1a]/20 dark:text-[#a88a68]/25"
            />
          </svg>

          <div className="relative z-10 max-w-md">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[var(--br-surface)]/80 text-[var(--br-primary)] border border-[var(--br-border)] mb-4">
              <Sparkles className="w-3 h-3" /> Zero-Assumption AI Workspace
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--br-text)] leading-[1.15] tracking-tight">
              Turn vague requests into{' '}
              <span className="text-[var(--br-primary)]">clear project briefs</span>
            </h1>
            <p className="mt-3 text-sm text-[var(--br-text-secondary)] leading-relaxed">
              Let BriefReady parse client emails into Confirmed, Unclear, and Missing pillars — with exact citations and ready-to-send clarification drafts.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('new')}
                className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold br-btn-primary cursor-pointer"
              >
                Get Started <ArrowRight className="w-4 h-4" />
              </button>
              {featuredBrief && (
                <button
                  type="button"
                  onClick={() => onSelectBrief(featuredBrief.id)}
                  className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold br-btn-secondary cursor-pointer"
                >
                  Open Latest Brief
                </button>
              )}
            </div>
          </div>

          <div className="relative z-10 hidden sm:flex items-center justify-center shrink-0 pr-2">
            <HeroClipboardIllustration className="w-32 h-32 md:w-40 md:h-40 drop-shadow-xl animate-float-slow" />
          </div>
        </div>

        {/* Quick Actions card */}
        <div className="xl:col-span-4 rounded-[26px] p-5 br-card flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-4 h-4 text-[var(--br-primary)]" />
              <h2 className="font-display text-base font-bold text-[var(--br-text)]">
                Quick Actions
              </h2>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('new')}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[var(--br-bg-elevated)] hover:bg-[var(--br-surface-soft)] border border-[var(--br-border)] transition cursor-pointer group"
              >
                <span className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--br-primary-soft)] text-[var(--br-primary)]">
                    <ClipboardPaste className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-semibold text-[var(--br-text)]">Paste Request</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--br-text-muted)] group-hover:translate-x-0.5 transition" />
              </button>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[var(--br-bg-elevated)] hover:bg-[var(--br-surface-soft)] border border-[var(--br-border)] transition cursor-pointer group"
              >
                <span className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--br-unclear-bg)] text-[var(--br-unclear-badge)]">
                    <Upload className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-semibold text-[var(--br-text)]">Upload File (.txt / .md)</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--br-text-muted)] group-hover:translate-x-0.5 transition" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.eml"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => onLoadSample(SAMPLE_REQUESTS[0])}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[var(--br-bg-elevated)] hover:bg-[var(--br-surface-soft)] border border-[var(--br-border)] transition cursor-pointer group"
              >
                <span className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--br-confirmed-bg)] text-[var(--br-confirmed-badge)]">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-semibold text-[var(--br-text)]">Try Sample Request</span>
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--br-text-muted)] group-hover:translate-x-0.5 transition" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Highlighted Project Analysis Card (the green-circled section from reference 2!) + Recent Briefs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 rounded-[26px] p-5 sm:p-6 br-card-elevated">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl flex items-center justify-center bg-[var(--br-primary-soft)] text-[var(--br-primary)]">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[var(--br-text)]">
                  Project Analysis
                </h2>
                <p className="text-xs text-[var(--br-text-muted)]">
                  {featuredBrief
                    ? `Latest brief: ${featuredBrief.title} (${briefs.length} total scoped)`
                    : 'No briefs analyzed yet'}
                </p>
              </div>
            </div>
            {featuredBrief && (
              <button
                type="button"
                onClick={() => onSelectBrief(featuredBrief.id)}
                className="text-xs font-bold text-[var(--br-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Open Split View <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 3 Semantic Pillar Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <button
              type="button"
              onClick={() => featuredBrief && onSelectBrief(featuredBrief.id, 'confirmed')}
              className="text-left rounded-2xl p-4 bg-[var(--br-confirmed-bg)] border border-[var(--br-confirmed-border)] hover:scale-[1.01] transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[var(--br-confirmed-badge)] text-white shrink-0 shadow-sm">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--br-confirmed-text)] opacity-85">
                    Confirmed
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[var(--br-confirmed-text)] leading-tight">
                    {featuredBrief ? featuredCounts.confirmed : 0}
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] font-medium text-[var(--br-confirmed-text)] opacity-75">
                {totals.confirmed} across all briefs
              </p>
            </button>

            <button
              type="button"
              onClick={() => featuredBrief && onSelectBrief(featuredBrief.id, 'unclear')}
              className="text-left rounded-2xl p-4 bg-[var(--br-unclear-bg)] border border-[var(--br-unclear-border)] hover:scale-[1.01] transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[var(--br-unclear-badge)] text-white shrink-0 shadow-sm">
                  <HelpCircle className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--br-unclear-text)] opacity-85">
                    Unclear
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[var(--br-unclear-text)] leading-tight">
                    {featuredBrief ? featuredCounts.unclear : 0}
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] font-medium text-[var(--br-unclear-text)] opacity-75">
                {totals.unclear} across all briefs
              </p>
            </button>

            <button
              type="button"
              onClick={() => featuredBrief && onSelectBrief(featuredBrief.id, 'missing')}
              className="text-left rounded-2xl p-4 bg-[var(--br-missing-bg)] border border-[var(--br-missing-border)] hover:scale-[1.01] transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[var(--br-missing-badge)] text-white shrink-0 shadow-sm">
                  <XCircle className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--br-missing-text)] opacity-85">
                    Missing
                  </p>
                  <p className="font-display text-2xl font-extrabold text-[var(--br-missing-text)] leading-tight">
                    {featuredBrief ? featuredCounts.missing : 0}
                  </p>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] font-medium text-[var(--br-missing-text)] opacity-75">
                {totals.missing} across all briefs
              </p>
            </button>
          </div>

          {/* AI Summary strip (matching reference 2) */}
          <div className="mt-4 rounded-2xl p-4 bg-[var(--br-bg-elevated)] border border-[var(--br-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--br-unclear-bg)] text-[var(--br-unclear-badge)] shrink-0 mt-0.5">
                <Lightbulb className="w-4 h-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[var(--br-text)]">AI Summary</p>
                <p className="text-xs sm:text-sm text-[var(--br-text-secondary)] leading-relaxed mt-0.5 line-clamp-2">
                  {featuredBrief
                    ? featuredBrief.aiSummary
                    : 'Paste a raw client email in New Brief to generate a cited zero-assumption breakdown and tailored email draft.'}
                </p>
              </div>
            </div>

            {featuredBrief && (
              <button
                type="button"
                onClick={() => onSelectBrief(featuredBrief.id)}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer self-start sm:self-center"
              >
                View Details <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Recent Briefs card (hidden behind guest prompt in Guest Mode) */}
        <div className="xl:col-span-4 rounded-[26px] p-5 br-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[var(--br-text)]">
              {isGuest ? 'Guest Mode' : 'Recent Briefs'}
            </h2>
            {!isGuest && (
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-[var(--br-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                See all <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>

          {isGuest ? (
            <div className="flex-1 flex flex-col justify-between gap-4 rounded-2xl p-4 bg-[var(--br-bg-elevated)] border border-[var(--br-border)]">
              <div className="space-y-2.5">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--br-primary-soft)] text-[var(--br-primary)]">
                  <Lock className="w-5 h-5" />
                </div>
                <p className="font-display text-sm font-bold text-[var(--br-text)]">
                  Temporary Session Active
                </p>
                <p className="text-xs text-[var(--br-text-secondary)] leading-relaxed">
                  You have <strong>{guestRemaining} of {guestMax}</strong> analyses left in this session. Nothing is stored — history is forgotten once you leave.
                </p>
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth?.('signup')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full py-2.5 px-4 text-xs font-semibold br-btn-primary cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" /> Create Free Account
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth?.('login')}
                  className="w-full rounded-full py-2 px-4 text-xs font-semibold br-btn-secondary cursor-pointer"
                >
                  Already have an account? Sign In
                </button>
              </div>
            </div>
          ) : briefs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <FileText className="w-8 h-8 text-[var(--br-text-muted)] mb-2" />
              <p className="text-xs text-[var(--br-text-muted)]">No analyzed briefs yet.</p>
            </div>
          ) : (
            <div className="space-y-2.5 flex-1">
              {briefs.slice(0, 4).map((brief) => {
                const c = getBriefCounts(brief);
                return (
                  <button
                    key={brief.id}
                    type="button"
                    onClick={() => onSelectBrief(brief.id)}
                    className="w-full text-left flex items-center gap-3 p-3 rounded-2xl bg-[var(--br-bg-elevated)] hover:bg-[var(--br-surface-soft)] border border-[var(--br-border)] transition cursor-pointer group"
                  >
                    <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--br-primary-soft)] text-[var(--br-primary)] shrink-0">
                      <FileText className="w-4 h-4" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--br-text)] truncate group-hover:text-[var(--br-primary)] transition">
                        {brief.title}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[var(--br-text-muted)]">
                        <span>{formatRelativeDate(brief.updatedAt)}</span>
                        <span>•</span>
                        <span className="text-[var(--br-confirmed-badge)] font-semibold">{c.confirmed}C</span>
                        <span className="text-[var(--br-unclear-badge)] font-semibold">{c.unclear}U</span>
                        <span className="text-[var(--br-missing-badge)] font-semibold">{c.missing}M</span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--br-text-muted)] group-hover:translate-x-0.5 transition shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
