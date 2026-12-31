import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { getBriefCounts } from '../services/mockEngine';

export function HistoryView({
  briefs,
  mode = 'history', // 'history' | 'saved'
  searchQuery,
  onSelectBrief,
  onToggleArchive,
  onDeleteBrief,
  onNewBrief,
}) {
  const [statusFilter, setStatusFilter] = useState(mode === 'saved' ? 'active' : 'all');

  const filtered = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return briefs.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        b.rawText.toLowerCase().includes(q)
      );
    });
  }, [briefs, statusFilter, searchQuery]);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--br-text)]">
            {mode === 'saved' ? 'Saved Briefs' : 'Project History'}
          </h1>
          <p className="text-sm text-[var(--br-text-secondary)] mt-0.5">
            {briefs.length} analyzed brief{briefs.length === 1 ? '' : 's'} stored in your scoping workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewBrief}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold br-btn-primary cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Brief
        </button>
      </div>

      {/* Filter pills matching Reference 2 ("All / Active / Archived") */}
      <div className="inline-flex p-1 rounded-full bg-[var(--br-surface-soft)] border border-[var(--br-border)]">
        {[
          { id: 'all', label: 'All' },
          { id: 'active', label: 'Active' },
          { id: 'archived', label: 'Archived' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              statusFilter === tab.id
                ? 'br-btn-primary text-[#fffaf4]'
                : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[26px] p-12 br-card text-center">
          <FileText className="w-10 h-10 text-[var(--br-text-muted)] mx-auto mb-3" />
          <h3 className="font-display text-base font-bold text-[var(--br-text)]">
            No matching briefs found
          </h3>
          <p className="text-xs sm:text-sm text-[var(--br-text-muted)] mt-1">
            Try clearing your search or analyze a new client request.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((brief) => {
            const c = getBriefCounts(brief);
            return (
              <article
                key={brief.id}
                className="rounded-[24px] p-5 br-card hover:border-[var(--br-accent)] hover:shadow-md transition flex flex-col justify-between gap-4 group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-[var(--br-primary-soft)] text-[var(--br-primary)] shrink-0">
                      <FileText className="w-5 h-5" />
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleArchive(brief.id)}
                        title={brief.status === 'archived' ? 'Restore brief' : 'Archive brief'}
                        className="p-1.5 rounded-lg text-[var(--br-text-muted)] hover:bg-[var(--br-surface-soft)] hover:text-[var(--br-primary)] transition cursor-pointer"
                      >
                        {brief.status === 'archived' ? (
                          <ArchiveRestore className="w-4 h-4" />
                        ) : (
                          <Archive className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBrief(brief.id)}
                        title="Delete brief"
                        className="p-1.5 rounded-lg text-[var(--br-text-muted)] hover:bg-[var(--br-missing-bg)] hover:text-[var(--br-missing-badge)] transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-display text-base font-bold text-[var(--br-text)] mt-3 group-hover:text-[var(--br-primary)] transition">
                    {brief.title}
                  </h3>
                  <p className="text-xs font-medium text-[var(--br-text-muted)] mt-0.5">
                    {brief.clientName}
                  </p>
                  <p className="text-xs text-[var(--br-text-secondary)] mt-2.5 line-clamp-2 leading-relaxed">
                    {brief.aiSummary}
                  </p>
                </div>

                <div className="space-y-3">
                  {/* Pillar badge counts */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--br-confirmed-bg)] text-[var(--br-confirmed-text)] border border-[var(--br-confirmed-border)]">
                      <CheckCircle2 className="w-3 h-3" /> {c.confirmed}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--br-unclear-bg)] text-[var(--br-unclear-text)] border border-[var(--br-unclear-border)]">
                      <HelpCircle className="w-3 h-3" /> {c.unclear}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--br-missing-bg)] text-[var(--br-missing-text)] border border-[var(--br-missing-border)]">
                      <XCircle className="w-3 h-3" /> {c.missing}
                    </span>
                  </div>

                  <div className="pt-3 border-t border-[var(--br-border)] flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--br-text-muted)]">
                      <Clock className="w-3 h-3" />
                      {new Date(brief.updatedAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectBrief(brief.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--br-primary)] hover:underline cursor-pointer"
                    >
                      Open Workspace <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
