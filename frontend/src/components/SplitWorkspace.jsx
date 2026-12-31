import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  ListChecks,
  Loader2,
  LogIn,
  Mail,
  Pencil,
  Plus,
  Quote,
  RefreshCw,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { LENGTH_OPTIONS, TONE_MODES } from '../data/seedData';
import { buildAnalysisPayload } from '../services/api';
import { countPillars, generateEmailDraft, getSpecificItemLabel } from '../services/mockEngine';

const PILLAR_META = {
  confirmed: {
    label: 'Confirmed',
    icon: CheckCircle2,
    bg: 'var(--br-confirmed-bg)',
    border: 'var(--br-confirmed-border)',
    badge: 'var(--br-confirmed-badge)',
    text: 'var(--br-confirmed-text)',
    mark: 'var(--br-confirmed-mark)',
  },
  unclear: {
    label: 'Unclear',
    icon: HelpCircle,
    bg: 'var(--br-unclear-bg)',
    border: 'var(--br-unclear-border)',
    badge: 'var(--br-unclear-badge)',
    text: 'var(--br-unclear-text)',
    mark: 'var(--br-unclear-mark)',
  },
  missing: {
    label: 'Missing',
    icon: XCircle,
    bg: 'var(--br-missing-bg)',
    border: 'var(--br-missing-border)',
    badge: 'var(--br-missing-badge)',
    text: 'var(--br-missing-text)',
    mark: 'var(--br-missing-mark)',
  },
};

function renderHighlightedText(rawText, items, showHighlights, activeItemId, onSelectItem) {
  if (!showHighlights) {
    return <span>{rawText}</span>;
  }

  const lowerText = rawText.toLowerCase();
  const candidates = items
    .filter((i) => i.citation && i.citation.trim().length > 2)
    .map((item) => {
      const idx = lowerText.indexOf(item.citation.toLowerCase());
      if (idx === -1) return null;
      return { start: idx, end: idx + item.citation.length, item };
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));

  const ranges = [];
  let cursorEnd = -1;
  for (const c of candidates) {
    if (c.start >= cursorEnd) {
      ranges.push(c);
      cursorEnd = c.end;
    }
  }

  if (ranges.length === 0) return <span>{rawText}</span>;

  const nodes = [];
  let pos = 0;
  for (const range of ranges) {
    if (range.start > pos) {
      nodes.push(<span key={`t-${pos}`}>{rawText.slice(pos, range.start)}</span>);
    }
    const meta = PILLAR_META[range.item.pillar] || PILLAR_META.confirmed;
    const isActive = activeItemId === range.item.id;
    nodes.push(
      <mark
        key={`m-${range.item.id}`}
        data-citation-id={range.item.id}
        onClick={() => onSelectItem(range.item.id, range.item.pillar)}
        title={`${meta.label}: ${range.item.title}`}
        className={`rounded-md px-1 py-0.5 cursor-pointer transition-all ${
          isActive ? 'ring-2 ring-[var(--br-primary)] animate-spotlight font-semibold' : 'hover:brightness-95'
        }`}
        style={{
          backgroundColor: meta.mark,
          color: 'var(--br-text)',
          borderBottom: `2px solid ${meta.badge}`,
        }}
      >
        {rawText.slice(range.start, range.end)}
      </mark>
    );
    pos = range.end;
  }
  if (pos < rawText.length) {
    nodes.push(<span key="t-end">{rawText.slice(pos)}</span>);
  }
  return nodes;
}

function listItemToString(entry) {
  if (typeof entry === 'string') return entry;
  if (entry && typeof entry === 'object') {
    return entry.item || entry.question || entry.title || entry.task || entry.text || JSON.stringify(entry);
  }
  return String(entry ?? '');
}

export function SplitWorkspace({
  brief,
  initialFilter = 'all',
  isGuest = false,
  isUnsaved = false,
  onSaveNewBrief,
  onDiscardUnsaved,
  onOpenAuth,
  onForgetGuestBrief,
  onBack,
  onUpdateBrief,
  onSaveBriefEdits,
  onDeleteBrief,
  onToast,
}) {
  const [pillarFilter, setPillarFilter] = useState(initialFilter);
  const [rightTab, setRightTab] = useState('pillars'); // 'pillars' | 'email' | 'extras'
  const [showHighlights, setShowHighlights] = useState(true);
  const [activeItemId, setActiveItemId] = useState(null);
  const [tone, setTone] = useState(brief?.tone || 'professional');
  const [length, setLength] = useState(brief?.length || 'standard');
  const [includedIds, setIncludedIds] = useState(() =>
    (brief?.items || []).filter((i) => i.pillar !== 'confirmed').map((i) => i.id)
  );
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [copiedKey, setCopiedKey] = useState(null);
  const [userEditedDraft, setUserEditedDraft] = useState(false);

  // Inline Edit Mode state (PATCH /api/briefs/:id — authenticated users only)
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdits, setSavingEdits] = useState(false);
  const [savingNewBrief, setSavingNewBrief] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editClient, setEditClient] = useState('');
  const [editRawText, setEditRawText] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editItems, setEditItems] = useState([]);
  const [editChecklist, setEditChecklist] = useState([]);
  const [editQuestions, setEditQuestions] = useState([]);
  const [editDraftEmail, setEditDraftEmail] = useState('');
  const [editError, setEditError] = useState('');

  const sourcePaneRef = useRef(null);

  useEffect(() => {
    setPillarFilter(initialFilter);
  }, [initialFilter, brief?.id]);

  useEffect(() => {
    if (!brief) return;
    setIsEditing(false);
    setEditError('');
    setTone(brief.tone || 'professional');
    setLength(brief.length || 'standard');
    const openIds = (brief.items || []).filter((i) => i.pillar !== 'confirmed').map((i) => i.id);
    setIncludedIds(openIds);

    const generated = generateEmailDraft(brief, {
      tone: brief.tone || 'professional',
      length: brief.length || 'standard',
      includedIds: openIds,
    });
    setDraftSubject(generated.subject);
    setDraftBody(typeof brief.draftEmail === 'string' && brief.draftEmail.trim() ? brief.draftEmail : generated.body);
    setUserEditedDraft(false);
    setActiveItemId(null);
  }, [brief?.id]);

  const enterEditMode = () => {
    if (!brief || isGuest) return;
    setEditTitle(brief.title || '');
    setEditClient(brief.clientName || '');
    setEditRawText(brief.rawText || '');
    setEditSummary(brief.aiSummary || '');
    setEditItems((brief.items || []).map((i) => ({ ...i })));
    setEditChecklist((brief.checklist || []).map(listItemToString));
    setEditQuestions((brief.questions || []).map(listItemToString));
    setEditDraftEmail(draftBody || brief.draftEmail || '');
    setEditError('');
    setIsEditing(true);
  };

  const handleSaveNew = async () => {
    if (!brief || isGuest || !onSaveNewBrief) return;
    setSavingNewBrief(true);
    try {
      await onSaveNewBrief(brief, { draftEmail: draftBody });
      onToast?.('Brief saved to your history!', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to save brief.', 'error');
    } finally {
      setSavingNewBrief(false);
    }
  };

  const cancelEditMode = () => {
    setIsEditing(false);
    setEditError('');
  };

  const handleSaveEdits = async () => {
    if (!brief || isGuest) return;
    setEditError('');

    const trimmedTitle = editTitle.trim();
    const trimmedRaw = editRawText.trim();
    if (!trimmedTitle) {
      setEditError('Project title cannot be empty.');
      return;
    }
    if (!trimmedRaw) {
      setEditError('Original client request cannot be empty.');
      return;
    }

    // Build PATCH payload containing ONLY changed fields per API contract
    const patch = {};
    if (trimmedTitle !== (brief.title || '').trim()) {
      patch.projectTitle = trimmedTitle;
    }
    const nextClient = editClient.trim();
    if (nextClient !== (brief.clientName || '').trim()) {
      patch.clientName = nextClient || null;
    }
    if (trimmedRaw !== (brief.rawText || '').trim()) {
      patch.originalRequest = trimmedRaw;
    }

    const cleanChecklist = editChecklist.map((s) => s.trim()).filter(Boolean);
    const cleanQuestions = editQuestions.map((s) => s.trim()).filter(Boolean);
    const prevChecklist = (brief.checklist || []).map(listItemToString);
    const prevQuestions = (brief.questions || []).map(listItemToString);

    const analysisChanged =
      editSummary.trim() !== (brief.aiSummary || '').trim() ||
      JSON.stringify(editItems) !== JSON.stringify(brief.items || []) ||
      JSON.stringify(cleanChecklist) !== JSON.stringify(prevChecklist) ||
      JSON.stringify(cleanQuestions) !== JSON.stringify(prevQuestions);

    if (analysisChanged) {
      patch.analysis = buildAnalysisPayload({
        ...brief,
        aiSummary: editSummary.trim(),
        items: editItems,
        checklist: cleanChecklist,
        questions: cleanQuestions,
      });
    }

    const normalizedPrevEmail = typeof brief.draftEmail === 'string' ? brief.draftEmail : '';
    const nextDraftEmail = editDraftEmail;
    if (nextDraftEmail !== normalizedPrevEmail && (userEditedDraft || nextDraftEmail.trim() !== '')) {
      patch.draftEmail = nextDraftEmail.trim() ? nextDraftEmail : null;
    }

    if (Object.keys(patch).length === 0) {
      setIsEditing(false);
      onToast?.('No changes to save.', 'info');
      return;
    }

    setSavingEdits(true);
    try {
      const updated = await onSaveBriefEdits(brief.id, patch);
      if (updated) {
        setDraftBody(
          typeof updated.draftEmail === 'string' && updated.draftEmail.trim()
            ? updated.draftEmail
            : editDraftEmail
        );
      }
      setIsEditing(false);
      setUserEditedDraft(false);
      onToast?.('Brief updated successfully.', 'success');
    } catch (err) {
      setEditError(err.message || 'Failed to update brief.');
      onToast?.(err.message || 'Failed to update brief.', 'error');
    } finally {
      setSavingEdits(false);
    }
  };

  const updateEditItem = (itemId, field, value) => {
    setEditItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item))
    );
  };

  const removeEditItem = (itemId) => {
    setEditItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const addEditItem = (pillar) => {
    const newItem = {
      id: `${pillar[0]}-new-${Date.now()}`,
      pillar,
      category: pillar === 'confirmed' ? 'Scope' : pillar === 'unclear' ? 'Clarification' : 'Missing Detail',
      title: '',
      citation: null,
      detail: '',
      ...(pillar !== 'confirmed' ? { question: '' } : {}),
    };
    setEditItems((prev) => [...prev, newItem]);
    if (pillarFilter !== 'all' && pillarFilter !== pillar) {
      setPillarFilter(pillar);
    }
  };

  const displayItems = isEditing ? editItems : brief?.items || [];

  const counts = useMemo(() => {
    const computed = countPillars(displayItems);
    if (!isEditing && brief?.statistics && typeof brief.statistics === 'object') {
      return {
        confirmed: Number.isFinite(Number(brief.statistics.confirmed))
          ? Number(brief.statistics.confirmed)
          : computed.confirmed,
        unclear: Number.isFinite(Number(brief.statistics.unclear))
          ? Number(brief.statistics.unclear)
          : computed.unclear,
        missing: Number.isFinite(Number(brief.statistics.missing))
          ? Number(brief.statistics.missing)
          : computed.missing,
      };
    }
    return computed;
  }, [displayItems, isEditing, brief?.statistics]);

  const hasChecklistOrQuestions =
    isEditing ||
    (Array.isArray(brief?.checklist) && brief.checklist.length > 0) ||
    (Array.isArray(brief?.questions) && brief.questions.length > 0) ||
    (brief?.structuredBrief && Object.keys(brief.structuredBrief).length > 0);

  const openItems = useMemo(
    () => (brief?.items || []).filter((i) => i.pillar !== 'confirmed'),
    [brief?.items]
  );

  const filteredItems = useMemo(() => {
    if (pillarFilter === 'all') return displayItems;
    return displayItems.filter((i) => i.pillar === pillarFilter);
  }, [displayItems, pillarFilter]);

  if (!brief) {
    return (
      <div className="br-card rounded-[26px] p-12 text-center">
        <p className="text-sm text-[var(--br-text-secondary)]">Select a project brief to inspect its analysis.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 px-5 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const regenerateDraft = (nextTone = tone, nextLength = length, nextIncluded = includedIds, notify = false) => {
    const generated = generateEmailDraft(brief, {
      tone: nextTone,
      length: nextLength,
      includedIds: nextIncluded,
    });
    setDraftSubject(generated.subject);
    setDraftBody(generated.body);
    if (isEditing) setEditDraftEmail(generated.body);
    setUserEditedDraft(false);
    onUpdateBrief?.(brief.id, { tone: nextTone, length: nextLength });
    if (notify) onToast?.(`Updated draft (${nextTone}, ${nextLength})`, 'success');
  };

  const handleToneChange = (nextTone) => {
    setTone(nextTone);
    regenerateDraft(nextTone, length, includedIds, false);
  };

  const handleLengthChange = (nextLength) => {
    setLength(nextLength);
    regenerateDraft(tone, nextLength, includedIds, false);
  };

  const toggleIncludedQuestion = (itemId) => {
    const next = includedIds.includes(itemId)
      ? includedIds.filter((id) => id !== itemId)
      : [...includedIds, itemId];
    setIncludedIds(next);
    regenerateDraft(tone, length, next, false);
  };

  const jumpToCitation = (item) => {
    if (isEditing) return;
    setActiveItemId(item.id);
    if (!item.citation) return;
    if (!showHighlights) setShowHighlights(true);
    setTimeout(() => {
      const el = sourcePaneRef.current?.querySelector(`[data-citation-id="${item.id}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 40);
  };

  const handleSourceMarkClick = (itemId, pillar) => {
    setActiveItemId(itemId);
    setRightTab('pillars');
    if (pillarFilter !== 'all' && pillarFilter !== pillar) {
      setPillarFilter('all');
    }
  };

  const copyText = async (text, key, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onToast?.(label, 'success');
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onToast?.('Clipboard permission denied — copy manually.', 'error');
    }
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Top Workspace Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 p-2 rounded-xl br-card text-[var(--br-text-secondary)] hover:text-[var(--br-primary)] transition cursor-pointer shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-xl">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Project title"
                  className="rounded-xl px-3.5 py-2 text-sm font-bold br-input"
                />
                <input
                  type="text"
                  value={editClient}
                  onChange={(e) => setEditClient(e.target.value)}
                  placeholder="Client name (optional)"
                  className="rounded-xl px-3.5 py-2 text-sm br-input"
                />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--br-text)] truncate">
                    {brief.title}
                  </h1>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      isGuest
                        ? 'bg-[var(--br-unclear-bg)] border-[var(--br-unclear-border)] text-[var(--br-unclear-text)]'
                        : isUnsaved
                        ? 'bg-[var(--br-unclear-bg)] border-[var(--br-unclear-border)] text-[var(--br-unclear-text)]'
                        : brief.status === 'archived'
                        ? 'bg-[var(--br-surface-soft)] border-[var(--br-border)] text-[var(--br-text-muted)]'
                        : 'bg-[var(--br-confirmed-bg)] border-[var(--br-confirmed-border)] text-[var(--br-confirmed-text)]'
                    }`}
                  >
                    {isGuest ? 'Temporary · Not Saved' : isUnsaved ? 'Unsaved' : brief.status}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--br-text-muted)] mt-0.5">
                  Client:{' '}
                  <span className="font-semibold text-[var(--br-text-secondary)]">
                    {brief.clientName || 'Client Contact'}
                  </span>
                  {' • '}
                  Updated{' '}
                  {new Date(brief.updatedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isGuest ? (
            <>
              <button
                type="button"
                onClick={onForgetGuestBrief}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
                title="Clear this temporary analysis from memory"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear & Forget
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth?.('signup')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[var(--br-primary)]" /> Sign In to Save
              </button>
            </>
          ) : isEditing ? (
            <>
              <button
                type="button"
                onClick={cancelEditMode}
                disabled={savingEdits}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer disabled:opacity-60"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdits}
                disabled={savingEdits}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold br-btn-primary cursor-pointer disabled:opacity-65"
              >
                {savingEdits ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" /> Save Changes
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              {isUnsaved && (
                <button
                  type="button"
                  onClick={handleSaveNew}
                  disabled={savingNewBrief}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold br-btn-primary cursor-pointer disabled:opacity-65"
                  title="Save this analysis to your project history"
                >
                  {savingNewBrief ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" /> Save Brief
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={enterEditMode}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
                title="Edit title, request, analysis, checklist, or email draft"
              >
                <Pencil className="w-3.5 h-3.5 text-[var(--br-primary)]" /> Edit
              </button>

              {isUnsaved ? (
                <button
                  type="button"
                  onClick={onDiscardUnsaved}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold br-btn-secondary text-[var(--br-missing-badge)] hover:bg-[var(--br-missing-bg)] cursor-pointer"
                  title="Discard unsaved analysis"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Discard
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const nextStatus = brief.status === 'archived' ? 'active' : 'archived';
                      onUpdateBrief?.(brief.id, { status: nextStatus });
                      onToast?.(
                        nextStatus === 'archived' ? 'Brief archived' : 'Brief restored to active',
                        'info'
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
                  >
                    {brief.status === 'archived' ? (
                      <>
                        <ArchiveRestore className="w-3.5 h-3.5" /> Restore
                      </>
                    ) : (
                      <>
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteBrief?.(brief.id)}
                    className="p-2 rounded-full br-btn-secondary text-[var(--br-missing-badge)] hover:bg-[var(--br-missing-bg)] cursor-pointer"
                    title="Delete brief"
                    aria-label="Delete brief"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </>
          )}

          {!isEditing && (
            <button
              type="button"
              onClick={() => setRightTab('email')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                isUnsaved ? 'br-btn-secondary' : 'br-btn-primary'
              }`}
            >
              <Mail className="w-3.5 h-3.5" /> Draft Reply
            </button>
          )}
        </div>
      </div>

      {/* Inline edit mode status / error bar */}
      {isEditing && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs border flex items-center justify-between gap-3 ${
            editError
              ? 'bg-[var(--br-missing-bg)] border-[var(--br-missing-border)] text-[var(--br-missing-text)]'
              : 'bg-[var(--br-primary-soft)]/70 border-[var(--br-border-strong)] text-[var(--br-text)]'
          }`}
        >
          <span>
            {editError ? (
              <strong>{editError}</strong>
            ) : (
              <>
                <strong>Edit Mode active:</strong> Modify any field across tabs — changes are preserved until you click <strong>Save Changes</strong> (no AI re-run).
              </>
            )}
          </span>
        </div>
      )}

      {/* Signature Project Analysis Summary Strip */}
      <div className="rounded-[24px] p-4 sm:p-5 br-card-elevated space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {['confirmed', 'unclear', 'missing'].map((pillar) => {
            const meta = PILLAR_META[pillar];
            const Icon = meta.icon;
            const selected = rightTab === 'pillars' && pillarFilter === pillar;
            return (
              <button
                key={pillar}
                type="button"
                onClick={() => {
                  setRightTab('pillars');
                  setPillarFilter((prev) => (prev === pillar ? 'all' : pillar));
                }}
                className={`text-left rounded-2xl px-4 py-3.5 border transition cursor-pointer flex items-center justify-between gap-3 ${
                  selected ? 'ring-2 ring-[var(--br-primary)] scale-[1.01]' : 'hover:scale-[1.005]'
                }`}
                style={{ backgroundColor: meta.bg, borderColor: meta.border }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 shadow-sm"
                    style={{ backgroundColor: meta.badge }}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold opacity-85" style={{ color: meta.text }}>
                      {meta.label}
                    </p>
                    <p
                      className="font-display text-2xl font-extrabold leading-tight"
                      style={{ color: meta.text }}
                    >
                      {counts[pillar]}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold opacity-75" style={{ color: meta.text }}>
                  {selected ? 'Filtered' : 'Filter'}
                </span>
              </button>
            );
          })}
        </div>

        {/* AI Summary bar */}
        <div className="rounded-2xl px-4 py-3 bg-[var(--br-bg-elevated)] border border-[var(--br-border)] flex items-start gap-3">
          <span className="w-8 h-8 rounded-xl flex items-center justify-center bg-[var(--br-unclear-bg)] text-[var(--br-unclear-badge)] shrink-0 mt-0.5">
            <Lightbulb className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)]">
              AI Summary • Zero-Assumption Extraction
            </p>
            {isEditing ? (
              <textarea
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                rows={3}
                className="w-full mt-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm br-input resize-y"
              />
            ) : (
              <p className="text-xs sm:text-sm text-[var(--br-text-secondary)] leading-relaxed mt-0.5">
                {brief.aiSummary}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* SPLIT-SCREEN WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT PANE: Original Client Request */}
        <section className="lg:col-span-5 rounded-[24px] br-card flex flex-col lg:sticky lg:top-24 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--br-border)] flex items-center justify-between gap-2 bg-[var(--br-bg-elevated)]">
            <div>
              <h2 className="font-display text-sm font-bold text-[var(--br-text)]">
                Original Client Request
              </h2>
              <p className="text-[11px] text-[var(--br-text-muted)]">
                {isEditing ? 'Editing original request text' : 'Click any highlight to inspect its analysis card'}
              </p>
            </div>
            {!isEditing && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowHighlights((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold br-btn-secondary cursor-pointer"
                  title={showHighlights ? 'Hide phrase highlights' : 'Show phrase highlights'}
                >
                  {showHighlights ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showHighlights ? 'Hide' : 'Show'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(brief.rawText, 'raw', 'Original text copied!')}
                  className="p-1.5 rounded-full br-btn-secondary cursor-pointer"
                  title="Copy raw request"
                  aria-label="Copy raw request"
                >
                  {copiedKey === 'raw' ? (
                    <Check className="w-3.5 h-3.5 text-[var(--br-confirmed-badge)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>

          {isEditing ? (
            <div className="p-4">
              <textarea
                value={editRawText}
                onChange={(e) => setEditRawText(e.target.value)}
                rows={11}
                className="w-full rounded-2xl px-4 py-3 text-sm leading-relaxed br-input resize-y"
              />
            </div>
          ) : (
            <div
              ref={sourcePaneRef}
              className="p-5 text-sm sm:text-[15px] leading-[1.8] text-[var(--br-text)] whitespace-pre-wrap max-h-[540px] overflow-y-auto"
            >
              {renderHighlightedText(
                brief.rawText,
                brief.items,
                showHighlights,
                activeItemId,
                handleSourceMarkClick
              )}
            </div>
          )}

          {/* Citation Legend */}
          <div className="px-5 py-3 border-t border-[var(--br-border)] bg-[var(--br-bg-elevated)] flex flex-wrap items-center gap-3 text-[11px] text-[var(--br-text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--br-confirmed-badge)' }} />
              Confirmed citation
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--br-unclear-badge)' }} />
              Unclear phrase
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--br-missing-badge)' }} />
              Missing (absent from text)
            </span>
          </div>
        </section>

        {/* RIGHT PANE: Analysis Pillars, Email Draft, Brief & Checklist */}
        <section className="lg:col-span-7 rounded-[24px] br-card overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-[var(--br-border)] bg-[var(--br-bg-elevated)] flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-full bg-[var(--br-surface-soft)] border border-[var(--br-border)] flex-wrap">
              <button
                type="button"
                onClick={() => setRightTab('pillars')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  rightTab === 'pillars'
                    ? 'br-btn-primary text-[#fffaf4]'
                    : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                }`}
              >
                Analysis Pillars ({displayItems.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('email')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                  rightTab === 'email'
                    ? 'br-btn-primary text-[#fffaf4]'
                    : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                }`}
              >
                <Mail className="w-3.5 h-3.5" /> Email Draft
              </button>
              {hasChecklistOrQuestions && (
                <button
                  type="button"
                  onClick={() => setRightTab('extras')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                    rightTab === 'extras'
                      ? 'br-btn-primary text-[#fffaf4]'
                      : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5" /> Brief & Checklist
                </button>
              )}
            </div>

            {rightTab === 'pillars' && (
              <div className="inline-flex items-center gap-1 flex-wrap">
                {['all', 'confirmed', 'unclear', 'missing'].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPillarFilter(key)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize transition cursor-pointer ${
                      pillarFilter === key
                        ? 'bg-[var(--br-primary-soft)] text-[var(--br-primary)] border border-[var(--br-border-strong)]'
                        : 'text-[var(--br-text-muted)] hover:text-[var(--br-text)] border border-transparent'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
            )}
          </div>

          {rightTab === 'pillars' ? (
            <div className="p-4 sm:p-5 space-y-3 max-h-[660px] overflow-y-auto">
              {isEditing && (
                <div className="flex flex-wrap items-center gap-2 pb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)] mr-1">
                    Add item:
                  </span>
                  {['confirmed', 'unclear', 'missing'].map((pillar) => (
                    <button
                      key={pillar}
                      type="button"
                      onClick={() => addEditItem(pillar)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold br-btn-secondary capitalize cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> {pillar}
                    </button>
                  ))}
                </div>
              )}

              {filteredItems.map((item) => {
                const meta = PILLAR_META[item.pillar] || PILLAR_META.confirmed;
                const Icon = meta.icon;
                const isActive = !isEditing && activeItemId === item.id;
                return (
                  <article
                    key={item.id}
                    onClick={() => jumpToCitation(item)}
                    className={`rounded-2xl p-4 border transition ${
                      isEditing ? '' : 'cursor-pointer hover:shadow-sm'
                    } ${isActive ? 'ring-2 ring-[var(--br-primary)] shadow-md' : ''}`}
                    style={{
                      backgroundColor: 'var(--br-surface)',
                      borderColor: isActive ? meta.badge : meta.border,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0 mt-0.5"
                          style={{ backgroundColor: meta.badge }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: meta.bg, color: meta.text }}
                            >
                              {meta.label}
                            </span>
                            {isEditing ? (
                              <input
                                type="text"
                                value={item.category || ''}
                                onChange={(e) => updateEditItem(item.id, 'category', e.target.value)}
                                placeholder="Category"
                                className="rounded-lg px-2 py-0.5 text-[11px] font-semibold br-input"
                              />
                            ) : (
                              <span className="text-[11px] font-semibold text-[var(--br-text-muted)]">
                                {item.category}
                              </span>
                            )}
                          </div>

                          {isEditing ? (
                            <input
                              type="text"
                              value={item.title || ''}
                              onChange={(e) => updateEditItem(item.id, 'title', e.target.value)}
                              placeholder="Item title"
                              className="w-full rounded-xl px-3 py-1.5 text-sm font-bold br-input"
                            />
                          ) : (
                            <h3 className="font-display text-sm sm:text-[15px] font-bold text-[var(--br-text)]">
                              {item.title}
                            </h3>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => removeEditItem(item.id)}
                          title="Remove item"
                          className="p-1.5 rounded-lg text-[var(--br-missing-badge)] hover:bg-[var(--br-missing-bg)] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2 pl-11 space-y-2">
                      {isEditing ? (
                        <>
                          <textarea
                            value={item.detail || ''}
                            onChange={(e) => updateEditItem(item.id, 'detail', e.target.value)}
                            placeholder="Description / impact"
                            rows={2}
                            className="w-full rounded-xl px-3 py-1.5 text-xs sm:text-sm br-input resize-y"
                          />
                          <input
                            type="text"
                            value={item.citation || ''}
                            onChange={(e) =>
                              updateEditItem(item.id, 'citation', e.target.value || null)
                            }
                            placeholder="Exact citation quote (optional)"
                            className="w-full rounded-xl px-3 py-1.5 text-xs br-input"
                          />
                          {item.pillar !== 'confirmed' && (
                            <input
                              type="text"
                              value={item.question || ''}
                              onChange={(e) => updateEditItem(item.id, 'question', e.target.value)}
                              placeholder="Suggested clarifying question"
                              className="w-full rounded-xl px-3 py-1.5 text-xs br-input"
                            />
                          )}
                        </>
                      ) : (
                        <>
                          <p className="text-xs sm:text-sm text-[var(--br-text-secondary)] leading-relaxed">
                            {item.detail}
                          </p>
                          {item.citation ? (
                            <div className="flex items-start gap-2 rounded-xl px-3 py-2 text-xs bg-[var(--br-bg-elevated)] border border-[var(--br-border)]">
                              <Quote className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: meta.badge }} />
                              <span className="italic text-[var(--br-text-secondary)]">“{item.citation}”</span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium bg-[var(--br-missing-bg)] text-[var(--br-missing-text)] border border-[var(--br-missing-border)]">
                              No citation — omitted from original client request
                            </div>
                          )}
                          {item.question && (
                            <div className="rounded-xl px-3 py-2 text-xs bg-[var(--br-primary-soft)]/55 border border-[var(--br-border)] text-[var(--br-text)]">
                              <span className="font-bold text-[var(--br-primary)]">Suggested question: </span>
                              {item.question}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : rightTab === 'email' ? (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-full bg-[var(--br-surface-soft)] border border-[var(--br-border)]">
                  {TONE_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleToneChange(m.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        tone === m.id
                          ? 'br-btn-primary text-[#fffaf4]'
                          : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex p-1 rounded-full bg-[var(--br-surface-soft)] border border-[var(--br-border)]">
                  {LENGTH_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleLengthChange(opt.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                        length === opt.id
                          ? 'bg-[var(--br-primary-soft)] text-[var(--br-primary)] border border-[var(--br-border-strong)]'
                          : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {openItems.length > 0 && (
                <div className="rounded-2xl p-3.5 bg-[var(--br-bg-elevated)] border border-[var(--br-border)]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)] mb-2">
                    Included Open Points ({includedIds.length}/{openItems.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {openItems.map((item) => {
                      const active = includedIds.includes(item.id);
                      const meta = PILLAR_META[item.pillar];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleIncludedQuestion(item.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                            active
                              ? 'shadow-xs'
                              : 'opacity-50 bg-transparent border-[var(--br-border)] text-[var(--br-text-muted)]'
                          }`}
                          style={
                            active
                              ? { backgroundColor: meta.bg, borderColor: meta.border, color: meta.text }
                              : undefined
                          }
                        >
                          <Check className={`w-3 h-3 ${active ? 'opacity-100' : 'opacity-0'}`} />
                          {getSpecificItemLabel(item)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)]">
                    Subject Line
                  </label>
                  {userEditedDraft && (
                    <span className="text-[11px] font-semibold text-[var(--br-primary)]">
                      Edited manually
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={draftSubject}
                  onChange={(e) => {
                    setDraftSubject(e.target.value);
                    setUserEditedDraft(true);
                  }}
                  className="w-full rounded-2xl px-4 py-2.5 text-sm font-semibold br-input"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)] mb-1.5">
                  Editable Client Reply
                </label>
                <textarea
                  value={isEditing ? editDraftEmail : draftBody}
                  onChange={(e) => {
                    if (isEditing) setEditDraftEmail(e.target.value);
                    else setDraftBody(e.target.value);
                    setUserEditedDraft(true);
                  }}
                  rows={12}
                  className="w-full rounded-2xl px-4 py-3.5 text-sm leading-relaxed br-input resize-y font-sans"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => regenerateDraft(tone, length, includedIds, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold br-btn-secondary cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `Subject: ${draftSubject}\n\n${isEditing ? editDraftEmail : draftBody}`,
                        'email',
                        'Email draft copied to clipboard!'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold br-btn-primary cursor-pointer"
                  >
                    {copiedKey === 'email' ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Draft
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 sm:p-5 space-y-5 max-h-[660px] overflow-y-auto">
              {/* Discovery Checklist */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[var(--br-text)] flex items-center gap-2">
                    <ListChecks className="w-4 h-4 text-[var(--br-primary)]" /> Discovery Checklist
                  </h3>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setEditChecklist((prev) => [...prev, ''])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold br-btn-secondary cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Item
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    {editChecklist.map((entry, idx) => (
                      <div key={`chk-edit-${idx}`} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={entry}
                          onChange={(e) =>
                            setEditChecklist((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder="Checklist item"
                          className="flex-1 rounded-xl px-3 py-2 text-xs sm:text-sm br-input"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditChecklist((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-lg text-[var(--br-missing-badge)] hover:bg-[var(--br-missing-bg)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (brief.checklist || []).length > 0 ? (
                  <ul className="space-y-2">
                    {brief.checklist.map((entry, idx) => (
                      <li
                        key={`chk-${idx}`}
                        className="flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 bg-[var(--br-bg-elevated)] border border-[var(--br-border)] text-xs sm:text-sm text-[var(--br-text-secondary)]"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[var(--br-confirmed-badge)]" />
                        <span>{listItemToString(entry)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--br-text-muted)] italic">No checklist items yet.</p>
                )}
              </div>

              {/* Clarifying Questions */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[var(--br-text)] flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-[var(--br-unclear-badge)]" /> Clarifying Questions
                  </h3>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setEditQuestions((prev) => [...prev, ''])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold br-btn-secondary cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Question
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    {editQuestions.map((q, idx) => (
                      <div key={`q-edit-${idx}`} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={q}
                          onChange={(e) =>
                            setEditQuestions((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder="Clarifying question"
                          className="flex-1 rounded-xl px-3 py-2 text-xs sm:text-sm br-input"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditQuestions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 rounded-lg text-[var(--br-missing-badge)] hover:bg-[var(--br-missing-bg)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (brief.questions || []).length > 0 ? (
                  <ol className="space-y-2">
                    {brief.questions.map((q, idx) => (
                      <li
                        key={`q-${idx}`}
                        className="flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 bg-[var(--br-unclear-bg)]/60 border border-[var(--br-unclear-border)] text-xs sm:text-sm text-[var(--br-text)]"
                      >
                        <span className="font-bold text-[var(--br-unclear-text)] shrink-0">
                          {idx + 1}.
                        </span>
                        <span>{listItemToString(q)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-xs text-[var(--br-text-muted)] italic">No extra questions yet.</p>
                )}
              </div>

              {brief.structuredBrief && Object.keys(brief.structuredBrief).length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="font-display text-sm font-bold text-[var(--br-text)]">
                    Structured Brief Details
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5">
                    {Object.entries(brief.structuredBrief).map(([key, value]) => (
                      <div
                        key={key}
                        className="rounded-xl px-3.5 py-2.5 bg-[var(--br-bg-elevated)] border border-[var(--br-border)] text-xs"
                      >
                        <p className="font-bold uppercase tracking-wider text-[10px] text-[var(--br-text-muted)] mb-1">
                          {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}
                        </p>
                        <p className="text-[var(--br-text-secondary)] whitespace-pre-wrap leading-relaxed">
                          {typeof value === 'string'
                            ? value
                            : Array.isArray(value)
                            ? value.map((v) => (typeof v === 'string' ? `• ${v}` : `• ${JSON.stringify(v)}`)).join('\n')
                            : JSON.stringify(value, null, 2)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
