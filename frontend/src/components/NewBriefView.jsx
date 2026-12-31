import React, { useEffect, useRef, useState } from 'react';
import {
  FileEdit,
  Loader2,
  Lock,
  LogIn,
  Mic,
  MicOff,
  Paperclip,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { LENGTH_OPTIONS, SAMPLE_REQUESTS, TONE_MODES } from '../data/seedData';

export function NewBriefView({
  initialDraft,
  defaultTone = 'professional',
  defaultLength = 'standard',
  isGuest = false,
  guestRemaining = 0,
  guestMax = 5,
  onOpenAuth,
  onAnalyze,
  analyzing,
  onToast,
}) {
  const [title, setTitle] = useState(initialDraft?.title || '');
  const [clientName, setClientName] = useState(initialDraft?.clientName || '');
  const [rawText, setRawText] = useState(initialDraft?.rawText || '');
  const [tone, setTone] = useState(defaultTone);
  const [length, setLength] = useState(defaultLength);
  const [listening, setListening] = useState(false);

  const fileRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (initialDraft) {
      setTitle(initialDraft.title || '');
      setClientName(initialDraft.clientName || '');
      setRawText(initialDraft.rawText || '');
    }
  }, [initialDraft]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result || ''));
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      onToast?.(`Loaded "${file.name}"`, 'success');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      onToast?.('Voice input is not supported in this browser — try Chrome or Edge.', 'info');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = (event) => {
      const chunk = Array.from(event.results)
        .slice(event.resultIndex)
        .map((r) => r[0].transcript)
        .join(' ');
      setRawText((prev) => (prev ? `${prev.trim()} ${chunk.trim()}` : chunk.trim()));
    };
    recognition.onerror = () => {
      setListening(false);
      onToast?.('Could not capture audio. Check microphone permissions.', 'error');
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
    onToast?.('Listening... speak your client notes.', 'info');
  };

  const guestLimitReached = isGuest && guestRemaining <= 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (guestLimitReached) {
      onToast?.('Guest limit reached. Sign in to keep analyzing with unlimited history!', 'error');
      return;
    }
    if (rawText.trim().length < 20) {
      onToast?.('Paste at least a sentence or two of the client request to analyze.', 'error');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    onAnalyze({ rawText: rawText.trim(), title: title.trim(), clientName: clientName.trim(), tone, length });
  };

  const loadSample = (sample) => {
    setTitle(sample.title);
    setClientName(sample.clientName);
    setRawText(sample.rawText);
    onToast?.(`Loaded sample: ${sample.title}`, 'info');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-up">
      {/* Header matching reference 1 ("Create a Project Brief") */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-[var(--br-primary-soft)] text-[var(--br-primary)] shrink-0 border border-[var(--br-border)]">
          <FileEdit className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--br-text)] tracking-tight">
            Create a Project Brief
          </h1>
          <p className="text-sm text-[var(--br-text-secondary)] mt-0.5">
            Paste a raw client request to extract Confirmed, Unclear, and Missing requirements — with zero assumptions.
          </p>
        </div>
      </div>

      {/* Main Composer Card (inspired directly by reference 1) */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[28px] p-5 sm:p-7 br-card-elevated relative overflow-hidden"
      >
        {/* Optional meta inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)] mb-1.5">
              Project Title (Optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Roast & Co. E-commerce Store"
              className="w-full rounded-2xl px-4 py-2.5 text-sm br-input"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--br-text-muted)] mb-1.5">
              Client Name (Optional)
            </label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g., Aarav Mehta"
              className="w-full rounded-2xl px-4 py-2.5 text-sm br-input"
            />
          </div>
        </div>

        {/* Mode + Length segmented controls (directly echoing Reference 1's pill bar!) */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="inline-flex items-center p-1 rounded-full bg-[var(--br-surface-soft)] border border-[var(--br-border)]">
            {TONE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setTone(m.id)}
                title={m.description}
                className={`px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  tone === m.id
                    ? 'br-btn-primary text-[#fffaf4]'
                    : 'text-[var(--br-text-secondary)] hover:text-[var(--br-text)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="hidden sm:block h-6 w-px bg-[var(--br-border)]" />

          <div className="inline-flex items-center p-1 rounded-full bg-[var(--br-surface-soft)] border border-[var(--br-border)]">
            {LENGTH_OPTIONS.filter((l) => l.id !== 'standard').map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLength((prev) => (prev === opt.id ? 'standard' : opt.id))}
                title={`${opt.label} (${opt.description}) — click again for balanced`}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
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

        {/* Large textarea with inline bottom toolbar */}
        <div className="relative rounded-3xl bg-[var(--br-bg-elevated)] border border-[var(--br-border)] focus-within:border-[var(--br-accent)] focus-within:ring-3 focus-within:ring-[#c87b3e]/18 transition">
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste your client request, email thread, WhatsApp message, or meeting notes here..."
            rows={8}
            className="w-full bg-transparent px-5 pt-5 pb-16 text-sm sm:text-[15px] leading-relaxed text-[var(--br-text)] placeholder:text-[var(--br-text-muted)] focus:outline-none resize-y min-h-[210px]"
          />

          <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] text-[var(--br-text-muted)]">
              <span>{rawText.trim().split(/\s+/).filter(Boolean).length} words</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">
                Draft preset: <strong className="text-[var(--br-text-secondary)] capitalize">{tone}</strong>,{' '}
                <strong className="text-[var(--br-text-secondary)] capitalize">{length}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Attach .txt, .md, or .eml file"
                aria-label="Attach file"
                className="p-2.5 rounded-full text-[var(--br-text-secondary)] hover:text-[var(--br-primary)] hover:bg-[var(--br-surface-soft)] transition cursor-pointer"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.eml"
                onChange={handleFileUpload}
                className="hidden"
              />

              <button
                type="button"
                onClick={toggleVoiceInput}
                title={listening ? 'Stop voice dictation' : 'Dictate client notes'}
                aria-label="Voice input"
                className={`p-2.5 rounded-full transition cursor-pointer ${
                  listening
                    ? 'bg-[var(--br-missing-badge)] text-white animate-pulse'
                    : 'text-[var(--br-text-secondary)] hover:text-[var(--br-primary)] hover:bg-[var(--br-surface-soft)]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <button
                type="submit"
                disabled={analyzing || guestLimitReached}
                className="inline-flex items-center gap-2 rounded-full pl-5 pr-4 py-2.5 text-sm font-semibold br-btn-primary cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Analyzing...
                  </>
                ) : guestLimitReached ? (
                  <>
                    <Lock className="w-4 h-4" /> Limit Reached
                  </>
                ) : (
                  <>
                    Analyze <Send className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Guest session rate-limit banner */}
        {isGuest && (
          <div
            className={`mt-4 rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 text-xs ${
              guestLimitReached
                ? 'bg-[var(--br-missing-bg)] border-[var(--br-missing-border)] text-[var(--br-missing-text)]'
                : 'bg-[var(--br-bg-elevated)] border-[var(--br-border)] text-[var(--br-text-secondary)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                {guestLimitReached ? (
                  <>
                    <strong>You used all {guestMax} free guest analyses.</strong> Sign in or create an account for unlimited scoping and saved history.
                  </>
                ) : (
                  <>
                    <strong>Guest Mode:</strong> {guestRemaining} of {guestMax} temporary analyses left. Results are not saved to history.
                  </>
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth?.(guestLimitReached ? 'signup' : 'login')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold br-btn-primary cursor-pointer"
            >
              <LogIn className="w-3 h-3" /> {guestLimitReached ? 'Create Account' : 'Sign In'}
            </button>
          </div>
        )}

        {/* Loading overlay when running AI analysis */}
        {analyzing && (
          <div className="mt-4 rounded-2xl p-4 bg-[var(--br-primary-soft)]/70 border border-[var(--br-border-strong)] flex items-center gap-3 text-sm text-[var(--br-text)]">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--br-primary)] shrink-0" />
            <div>
              <p className="font-semibold">Running zero-assumption requirement analysis...</p>
              <p className="text-xs text-[var(--br-text-secondary)]">
                Separating Confirmed facts, flagging Unclear language, spotting Missing specs, and citing verbatim phrases.
              </p>
            </div>
          </div>
        )}
      </form>

      {/* Sample client requests strip */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--br-text-muted)]">
          <Wand2 className="w-3.5 h-3.5 text-[var(--br-primary)]" />
          Try a Realistic Vague Client Request
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => loadSample(sample)}
              className="text-left rounded-2xl p-4 br-card hover:border-[var(--br-accent)] hover:bg-[var(--br-surface-soft)] transition cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[var(--br-text)] group-hover:text-[var(--br-primary)] transition">
                  {sample.title}
                </p>
                <Sparkles className="w-3.5 h-3.5 text-[var(--br-accent)] shrink-0" />
              </div>
              <p className="text-[11px] font-medium text-[var(--br-text-muted)] mt-0.5">
                {sample.clientName}
              </p>
              <p className="text-xs text-[var(--br-text-secondary)] mt-2 line-clamp-2 leading-relaxed">
                {sample.rawText}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
