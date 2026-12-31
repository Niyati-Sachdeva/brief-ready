import React, { useCallback, useEffect, useState } from 'react';
import { SplashScreen } from './components/SplashScreen';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardHome } from './components/DashboardHome';
import { NewBriefView } from './components/NewBriefView';
import { SplitWorkspace } from './components/SplitWorkspace';
import { HistoryView } from './components/HistoryView';
import { GuestHistoryGate } from './components/GuestHistoryGate';
import { SettingsView } from './components/SettingsView';
import { ToastContainer } from './components/Toast';
import {
  api,
  GUEST_MAX_ANALYSES,
  isUuid,
  loadSettings,
  loadStoredBriefs,
  loadStoredUser,
  saveSettings,
} from './services/api';

const THEME_KEY = 'briefready_dark_mode_v1';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState(() => loadStoredUser());
  const [isGuest, setIsGuest] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState('login');
  const [settings, setSettings] = useState(() => loadSettings());

  // Logged-in persistent briefs (only saved explicitly via Save Brief button)
  const [briefs, setBriefs] = useState(() => loadStoredBriefs());
  const [unsavedBrief, setUnsavedBrief] = useState(null);

  // Guest Mode ephemeral state — kept strictly in React memory (never persisted)
  const [guestBrief, setGuestBrief] = useState(null);
  const [guestAnalysesUsed, setGuestAnalysesUsed] = useState(0);

  const [activeView, setActiveView] = useState('home'); // home | new | workspace | history | saved | settings
  const [activeBriefId, setActiveBriefId] = useState(null);
  const [workspaceFilter, setWorkspaceFilter] = useState('all');
  const [composerDraft, setComposerDraft] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const guestRemaining = Math.max(0, GUEST_MAX_ANALYSES - guestAnalysesUsed);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(THEME_KEY, String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    if (!user || isGuest) return;
    api.listBriefs().then((list) => {
      if (Array.isArray(list)) setBriefs(list);
    });
  }, [user, isGuest]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleOpenAuth = (tab = 'login') => {
    setAuthInitialTab(tab);
    setShowAuthModal(true);
  };

  const handleContinueAsGuest = () => {
    setIsGuest(true);
    setUser(null);
    setShowAuthModal(false);
    setGuestBrief(null);
    setActiveView('home');
    addToast(
      `Entered Guest Mode — up to ${GUEST_MAX_ANALYSES} temporary analyses (no history saved).`,
      'info'
    );
  };

  const handleNavigate = (view) => {
    if (view === 'new') {
      setComposerDraft(null);
    }
    setActiveView(view);
  };

  const handleSelectBrief = async (briefId, filter = 'all') => {
    setActiveBriefId(briefId);
    setWorkspaceFilter(filter);
    setActiveView('workspace');

    if (!isGuest && isUuid(briefId)) {
      try {
        const fresh = await api.getBriefById(briefId);
        if (fresh) {
          setBriefs((prev) =>
            prev.some((b) => b.id === briefId)
              ? prev.map((b) => (b.id === briefId ? fresh : b))
              : [fresh, ...prev]
          );
        }
      } catch {
        // Keep currently loaded version if offline / endpoint unavailable
      }
    }
  };

  const handleLoadSample = (sample) => {
    setComposerDraft({
      title: sample.title,
      clientName: sample.clientName,
      rawText: sample.rawText,
    });
    setActiveView('new');
    addToast(`Loaded "${sample.title}" sample — hit Analyze!`, 'info');
  };

  const handleUploadFileText = (rawText, title) => {
    setComposerDraft({ title, clientName: '', rawText });
    setActiveView('new');
    addToast(`Loaded "${title}" — review and click Analyze.`, 'success');
  };

  const handleAnalyze = async (payload) => {
    if (isGuest && guestRemaining <= 0) {
      addToast('Guest limit reached. Sign in to continue!', 'error');
      return;
    }

    setAnalyzing(true);
    try {
      const created = await api.analyzeBrief(payload, { isGuest });
      if (isGuest) {
        // Ephemeral memory only — AI forgets previous brief and nothing is persisted
        setGuestBrief(created);
        setGuestAnalysesUsed((prev) => prev + 1);
        setActiveBriefId(created.id);
        setWorkspaceFilter('all');
        setComposerDraft(null);
        setActiveView('workspace');
        addToast(
          `Temporary analysis ready (${Math.max(0, guestRemaining - 1)}/${GUEST_MAX_ANALYSES} guest runs left).`,
          'success'
        );
      } else {
        // Do NOT auto-save! Hold as unsaved until the user clicks "Save Brief".
        setUnsavedBrief(created);
        setActiveBriefId(created.id);
        setWorkspaceFilter('all');
        setComposerDraft(null);
        setActiveView('workspace');
        addToast('Analysis ready — click "Save Brief" to add it to your history.', 'info');
      }
    } catch (err) {
      addToast(err.message || 'Analysis failed. Check backend connection in Settings.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleForgetGuestBrief = () => {
    setGuestBrief(null);
    setActiveBriefId(null);
    setActiveView('new');
    addToast('Temporary analysis cleared from memory.', 'info');
  };

  const handleSaveNewBrief = async (briefToSave, { draftEmail } = {}) => {
    if (isGuest || !briefToSave) return null;
    const saved = await api.saveBrief(briefToSave, { draftEmail });
    setBriefs((prev) => [saved, ...prev.filter((b) => b.id !== saved.id)]);
    setUnsavedBrief(null);
    setActiveBriefId(saved.id);
    return saved;
  };

  const handleDiscardUnsaved = () => {
    setUnsavedBrief(null);
    setActiveBriefId(null);
    setActiveView('new');
    addToast('Unsaved analysis discarded.', 'info');
  };

  const handleUpdateBrief = async (id, patch) => {
    if (isGuest) {
      setGuestBrief((prev) => (prev && prev.id === id ? { ...prev, ...patch } : prev));
      return null;
    }
    if (unsavedBrief && unsavedBrief.id === id) {
      const nextUnsaved = {
        ...unsavedBrief,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.projectTitle !== undefined ? { title: patch.projectTitle } : {}),
        ...(patch.clientName !== undefined ? { clientName: patch.clientName ?? '' } : {}),
        ...(patch.rawText !== undefined ? { rawText: patch.rawText } : {}),
        ...(patch.originalRequest !== undefined ? { rawText: patch.originalRequest } : {}),
        ...(patch.draftEmail !== undefined ? { draftEmail: patch.draftEmail } : {}),
        ...(patch.tone !== undefined ? { tone: patch.tone } : {}),
        ...(patch.length !== undefined ? { length: patch.length } : {}),
      };
      setUnsavedBrief(nextUnsaved);
      return nextUnsaved;
    }
    setBriefs((prev) =>
      prev.map((b) => (b.id === id ? { ...b, ...patch, updatedAt: new Date().toISOString() } : b))
    );
    return api.updateBrief(id, patch, { isGuest: false });
  };

  /**
   * Explicit Save Changes from Edit Mode (PATCH /api/briefs/:id).
   * If editing an unsaved brief, updates the unsaved copy locally without calling PATCH.
   */
  const handleSaveBriefEdits = async (id, patch) => {
    if (isGuest) return null;
    if (unsavedBrief && unsavedBrief.id === id) {
      const analysis = patch.analysis || null;
      const merged = {
        ...unsavedBrief,
        ...(patch.projectTitle !== undefined ? { title: patch.projectTitle } : {}),
        ...(patch.clientName !== undefined ? { clientName: patch.clientName ?? '' } : {}),
        ...(patch.originalRequest !== undefined ? { rawText: patch.originalRequest } : {}),
        ...(patch.draftEmail !== undefined ? { draftEmail: patch.draftEmail } : {}),
        ...(analysis
          ? {
              aiSummary: analysis.summary ?? unsavedBrief.aiSummary,
              checklist: analysis.checklist ?? unsavedBrief.checklist,
              questions: analysis.questions ?? unsavedBrief.questions,
              structuredBrief: analysis.brief ?? unsavedBrief.structuredBrief,
              statistics: analysis.statistics ?? unsavedBrief.statistics,
              items: [
                ...(analysis.requirements || []).map((r, i) => ({
                  id: r.id || `c-${i + 1}`,
                  pillar: 'confirmed',
                  ...r,
                })),
                ...(analysis.ambiguities || []).map((r, i) => ({
                  id: r.id || `u-${i + 1}`,
                  pillar: 'unclear',
                  ...r,
                })),
                ...(analysis.missingDecisions || []).map((r, i) => ({
                  id: r.id || `m-${i + 1}`,
                  pillar: 'missing',
                  ...r,
                })),
              ],
            }
          : {}),
      };
      setUnsavedBrief(merged);
      return merged;
    }

    const updated = await api.updateBrief(id, patch, { isGuest: false });
    if (updated) {
      setBriefs((prev) =>
        prev.some((b) => b.id === id)
          ? prev.map((b) => (b.id === id ? updated : b))
          : [updated, ...prev]
      );
    }
    return updated;
  };

  const handleToggleArchive = async (id) => {
    if (isGuest) return;
    const target = briefs.find((b) => b.id === id);
    if (!target) return;
    const nextStatus = target.status === 'archived' ? 'active' : 'archived';
    await handleUpdateBrief(id, { status: nextStatus });
    addToast(
      nextStatus === 'archived' ? `Archived "${target.title}"` : `Restored "${target.title}"`,
      'info'
    );
  };

  const handleDeleteBrief = async (id) => {
    if (isGuest) {
      handleForgetGuestBrief();
      return;
    }
    const target = briefs.find((b) => b.id === id);
    const next = await api.deleteBrief(id, { isGuest: false });
    setBriefs(next);
    if (activeBriefId === id) {
      setActiveBriefId(null);
      setActiveView('history');
    }
    addToast(target ? `Deleted "${target.title}"` : 'Brief deleted', 'info');
  };

  const handleSaveSettings = (next) => {
    saveSettings(next);
    setSettings(next);
  };

  const handleLogout = () => {
    api.logout();
    setUser(null);
    setBriefs([]);
    setIsGuest(false);
    setGuestBrief(null);
    setUnsavedBrief(null);
    setShowAuthModal(false);
    setActiveView('home');
    setActiveBriefId(null);
    addToast('Signed out cleanly.', 'info');
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    if (!isGuest && value.trim() && activeView !== 'history' && activeView !== 'saved') {
      setActiveView('history');
    }
  };

  const isCurrentUnsaved =
    !isGuest && Boolean(unsavedBrief && activeBriefId === unsavedBrief.id);

  const activeBrief = isGuest
    ? guestBrief
    : isCurrentUnsaved
    ? unsavedBrief
    : briefs.find((b) => b.id === activeBriefId) || null;

  const visibleBriefs = isGuest ? (guestBrief ? [guestBrief] : []) : briefs;
  const shouldShowAuthScreen = (!user && !isGuest) || showAuthModal;

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--br-bg)] text-[var(--br-text)]">
      {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}

      {shouldShowAuthScreen ? (
        <div className="flex-1 overflow-y-auto">
          <AuthScreen
            initialTab={authInitialTab}
            isReturningFromGuest={isGuest && showAuthModal}
            onBackToApp={() => setShowAuthModal(false)}
            onContinueAsGuest={handleContinueAsGuest}
            onAuthenticated={(authedUser) => {
              setUser(authedUser);
              setIsGuest(false);
              setGuestBrief(null);
              setShowAuthModal(false);
              setActiveView('home');
            }}
            onToast={addToast}
          />
        </div>
      ) : (
        <div className="flex h-full w-full overflow-hidden">
          <Sidebar
            activeView={activeView}
            onNavigate={handleNavigate}
            briefs={visibleBriefs}
            activeBriefId={activeBriefId}
            onSelectBrief={handleSelectBrief}
            onDeleteBrief={handleDeleteBrief}
            user={user}
            isGuest={isGuest}
            guestRemaining={guestRemaining}
            guestMax={GUEST_MAX_ANALYSES}
            onOpenAuth={handleOpenAuth}
            onLogout={handleLogout}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            <TopBar
              searchQuery={searchQuery}
              onSearchChange={handleSearchChange}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((v) => !v)}
              user={user}
              isGuest={isGuest}
              guestRemaining={guestRemaining}
              guestMax={GUEST_MAX_ANALYSES}
              onOpenAuth={handleOpenAuth}
              onReplaySplash={() => setShowSplash(true)}
              onToast={addToast}
            />

            <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
              <div className="max-w-7xl mx-auto pb-8">
                {activeView === 'home' && (
                  <DashboardHome
                    briefs={visibleBriefs}
                    isGuest={isGuest}
                    guestRemaining={guestRemaining}
                    guestMax={GUEST_MAX_ANALYSES}
                    onOpenAuth={handleOpenAuth}
                    onNavigate={handleNavigate}
                    onSelectBrief={handleSelectBrief}
                    onLoadSample={handleLoadSample}
                    onUploadFileText={handleUploadFileText}
                  />
                )}

                {activeView === 'new' && (
                  <NewBriefView
                    initialDraft={composerDraft}
                    defaultTone={settings.defaultTone}
                    defaultLength={settings.defaultLength}
                    isGuest={isGuest}
                    guestRemaining={guestRemaining}
                    guestMax={GUEST_MAX_ANALYSES}
                    onOpenAuth={handleOpenAuth}
                    onAnalyze={handleAnalyze}
                    analyzing={analyzing}
                    onToast={addToast}
                  />
                )}

                {activeView === 'workspace' && (
                  <SplitWorkspace
                    brief={activeBrief}
                    initialFilter={workspaceFilter}
                    isGuest={isGuest}
                    isUnsaved={isCurrentUnsaved}
                    onSaveNewBrief={handleSaveNewBrief}
                    onDiscardUnsaved={handleDiscardUnsaved}
                    onOpenAuth={handleOpenAuth}
                    onForgetGuestBrief={handleForgetGuestBrief}
                    onBack={() => setActiveView('home')}
                    onUpdateBrief={handleUpdateBrief}
                    onSaveBriefEdits={handleSaveBriefEdits}
                    onDeleteBrief={handleDeleteBrief}
                    onToast={addToast}
                  />
                )}

                {(activeView === 'history' || activeView === 'saved') &&
                  (isGuest ? (
                    <GuestHistoryGate
                      mode={activeView}
                      remaining={guestRemaining}
                      max={GUEST_MAX_ANALYSES}
                      onOpenAuth={handleOpenAuth}
                      onNewBrief={() => handleNavigate('new')}
                    />
                  ) : (
                    <HistoryView
                      briefs={briefs}
                      mode={activeView}
                      searchQuery={searchQuery}
                      onSelectBrief={handleSelectBrief}
                      onToggleArchive={handleToggleArchive}
                      onDeleteBrief={handleDeleteBrief}
                      onNewBrief={() => handleNavigate('new')}
                    />
                  ))}

                {activeView === 'settings' && (
                  <SettingsView
                    user={user}
                    isGuest={isGuest}
                    onOpenAuth={handleOpenAuth}
                    settings={settings}
                    onSaveSettings={handleSaveSettings}
                    darkMode={darkMode}
                    onToggleDarkMode={() => setDarkMode((v) => !v)}
                    onReplaySplash={() => setShowSplash(true)}
                    onToast={addToast}
                  />
                )}
              </div>
            </main>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
