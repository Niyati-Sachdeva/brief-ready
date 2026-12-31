import { countPillars, deriveTitle, generateEmailDraft } from './mockEngine';

export const DEPLOYED_API_URL = 'https://brief-ready-rl53.onrender.com/api';

export const AUTH_STORAGE_KEYS = {
  token: 'briefready_token',
  user: 'briefready_user',
  briefs: 'briefready_briefs_v1',
  settings: 'briefready_settings_v1',
};

export const GUEST_MAX_ANALYSES = 5;

export const DEFAULT_SETTINGS = {
  defaultTone: 'professional',
  defaultLength: 'standard',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function getStoredToken() {
  try {
    return localStorage.getItem(AUTH_STORAGE_KEYS.token);
  } catch {
    return null;
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      defaultTone: parsed.defaultTone || DEFAULT_SETTINGS.defaultTone,
      defaultLength: parsed.defaultLength || DEFAULT_SETTINGS.defaultLength,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(next) {
  localStorage.setItem(AUTH_STORAGE_KEYS.settings, JSON.stringify(next));
}

export function loadStoredUser() {
  try {
    const token = getStoredToken();
    const raw = localStorage.getItem(AUTH_STORAGE_KEYS.user);
    if (!token || !raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredSession(user, token) {
  if (user) {
    localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(user));
  } else {
    localStorage.removeItem(AUTH_STORAGE_KEYS.user);
  }
  if (token) {
    localStorage.setItem(AUTH_STORAGE_KEYS.token, token);
  } else {
    localStorage.removeItem(AUTH_STORAGE_KEYS.token);
  }
}

export function loadStoredBriefs() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEYS.briefs);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredBriefs(briefs) {
  localStorage.setItem(AUTH_STORAGE_KEYS.briefs, JSON.stringify(briefs));
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const baseUrl = (import.meta.env.VITE_API_URL || DEPLOYED_API_URL).replace(/\/$/, '');
  const url = `${baseUrl}${path}`;

  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    const netErr = new Error(
      'Unable to connect to BriefReady server. Please check your internet connection and try again.'
    );
    netErr.status = 0;
    throw netErr;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      res.status === 429
        ? data.message || 'Too many requests. Please wait a few seconds before trying again.'
        : data.message || data.error || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function normalizePillarEntry(entry, pillar, index, defaultCategory) {
  if (typeof entry === 'string') {
    return {
      id: `${pillar[0]}-${index + 1}`,
      pillar,
      category: defaultCategory,
      title: entry.trim(),
      citation: null,
      detail:
        pillar === 'confirmed'
          ? 'Explicitly extracted from the client request.'
          : pillar === 'unclear'
          ? 'Flagged as ambiguous or needing clearer acceptance criteria.'
          : 'Not specified in the client request.',
      question:
        pillar === 'confirmed'
          ? undefined
          : `Could you clarify details around "${entry.trim()}"?`,
    };
  }

  const obj = entry && typeof entry === 'object' ? entry : {};

  // Match exact backend Gemini schema:
  // - requirements: { id, title, category, status: 'confirmed'|'unclear', description, evidence: { quote } }
  // - ambiguities:  { phrase, explanation, question }
  // - missingDecisions: { decision, importance, explanation }
  const resolvedPillar =
    pillar === 'confirmed' && obj.status === 'unclear' ? 'unclear' : pillar;

  const rawEvidence = obj.evidence;
  const citationCandidate =
    obj.citation ??
    obj.quote ??
    obj.exactQuote ??
    obj.sourceQuote ??
    (rawEvidence && typeof rawEvidence === 'object' ? rawEvidence.quote : rawEvidence) ??
    obj.phrase ??
    obj.sourceText ??
    null;

  const phraseLabel =
    typeof obj.phrase === 'string' && obj.phrase.trim()
      ? `Clarify "${obj.phrase.trim()}"`
      : null;

  const title =
    obj.title ||
    obj.decision ||
    obj.requirement ||
    obj.item ||
    obj.topic ||
    obj.name ||
    obj.issue ||
    obj.summary ||
    obj.text ||
    phraseLabel ||
    `${defaultCategory} #${index + 1}`;

  const detail =
    obj.detail ||
    obj.description ||
    obj.reason ||
    obj.explanation ||
    obj.impact ||
    obj.whyItMatters ||
    obj.note ||
    (resolvedPillar === 'confirmed'
      ? 'Explicitly stated in the original client request.'
      : resolvedPillar === 'unclear'
      ? 'Ambiguous wording requires clarification before scoping.'
      : 'Missing critical detail not mentioned in the client request.');

  const cleanDecision = String(title)
    .replace(/\s+(?:not specified|not stated|not defined|not mentioned|missing|unknown|undefined|unclear)\.?$/i, '')
    .trim();
  const question =
    obj.question ||
    obj.clarification ||
    obj.clarifyingQuestion ||
    obj.suggestedQuestion ||
    (resolvedPillar === 'confirmed'
      ? undefined
      : `Could you confirm ${cleanDecision.charAt(0).toLowerCase()}${cleanDecision.slice(1)}?`);

  const GENERIC_LABELS = new Set([
    'missing decision',
    'missing detail',
    'ambiguity',
    'requirement',
    'clarification',
    'unclear',
    'missing',
    'confirmed',
    'other',
    'general',
  ]);

  function inferTopic(text, fallback) {
    const s = String(text || '');
    if (/\b(deadline|timeline|launch date|delivery|schedule|milestone|days|weeks|months|duration|time\s?frame|when)\b/i.test(s)) return 'Timeline & Deadline';
    if (/\b(budget|cost|price|pricing|fee|lump\s?sum|payment terms|currency|quote|spend|invest)\b/i.test(s)) return 'Budget';
    if (/\b(stripe|razorpay|upi|paypal|gateway|checkout|refund|billing|subscription|invoice|tax|gst)\b/i.test(s)) return 'Payments & Tax';
    if (/\b(login|sign\s?up|auth|oauth|sso|otp|2fa|password|verification)\b/i.test(s)) return 'Authentication';
    if (/\b(role|roles|permission|rbac|admin|access control|volunteer|staff|tenant)\b/i.test(s)) return 'User Roles & Permissions';
    if (/\b(figma|design|wireframe|brand|logo|ui\/ux|theme|color|aesthetic|mockup|copywriting|asset)\b/i.test(s)) return 'Design & Brand Assets';
    if (/\b(host|hosting|domain|deploy|deployment|aws|vercel|server|cloud|database|postgres|storage|maintenance|support|sla)\b/i.test(s)) return 'Hosting & Deployment';
    if (/\b(security|encrypt|compliance|gdpr|soc\s?2|privacy|audit)\b/i.test(s)) return 'Security & Compliance';
    if (/\b(slack|notion|whatsapp|api|webhook|integrat|sync|third[- ]party|analytics|crm)\b/i.test(s)) return 'Integrations';
    if (/\b(speed|fast|performance|lighthouse|latency|load|traffic|concurrent|scale|users|sku|volume)\b/i.test(s)) return 'Scale & Performance';
    if (/\b(shipping|delivery zone|carrier|warehouse|inventory|variant)\b/i.test(s)) return 'Shipping & Catalog';
    if (/\b(mobile|ios|android|responsive|browser|offline|platform|device|web app)\b/i.test(s)) return 'Platform & Devices';
    if (/\b(notification|push|email|sms|alert|reminder)\b/i.test(s)) return 'Notifications';
    if (/\b(content|cms|upload|file type|size limit|version|video|media)\b/i.test(s)) return 'Content & File Specs';
    if (/\b(scope|mvp|phase|priority|optional|nice to have)\b/i.test(s)) return 'MVP Scope';
    return fallback;
  }

  const rawCategory = obj.category || obj.type || obj.area || '';
  const isGenericCat = !rawCategory || GENERIC_LABELS.has(String(rawCategory).trim().toLowerCase());
  const specificCategory = isGenericCat
    ? inferTopic(`${title} ${detail} ${question || ''}`, defaultCategory)
    : String(rawCategory);

  return {
    id: obj.id || `${resolvedPillar[0]}-${index + 1}`,
    pillar: resolvedPillar,
    category: specificCategory,
    title: String(title),
    citation:
      typeof citationCandidate === 'string' && citationCandidate.trim()
        ? citationCandidate.trim()
        : null,
    detail: String(detail),
    ...(obj.importance ? { importance: obj.importance } : {}),
    ...(question ? { question: String(question) } : {}),
  };
}

/**
 * Rebuilds the exact backend `analysis` object contract for PATCH /api/briefs/:id
 */
export function buildAnalysisPayload(brief) {
  const items = Array.isArray(brief?.items) ? brief.items : [];
  const requirements = items
    .filter((i) => i.pillar === 'confirmed')
    .map((i, idx) => ({
      id: i.id || `req-${idx + 1}`,
      title: i.title,
      category: i.category,
      status: 'confirmed',
      description: i.detail,
      evidence: { quote: i.citation || '' },
      citation: i.citation || null,
    }));
  const ambiguities = items
    .filter((i) => i.pillar === 'unclear')
    .map((i) => ({
      phrase: i.citation || i.title,
      title: i.title,
      category: i.category,
      explanation: i.detail,
      question: i.question || `Could you clarify "${i.title}"?`,
    }));
  const missingDecisions = items
    .filter((i) => i.pillar === 'missing')
    .map((i) => ({
      decision: i.title,
      title: i.title,
      category: i.category,
      importance: i.importance || 'high',
      explanation: i.detail,
      ...(i.question ? { question: i.question } : {}),
    }));

  const stats = countPillars(items);
  const existingBriefObj =
    brief?.structuredBrief && typeof brief.structuredBrief === 'object' && !Array.isArray(brief.structuredBrief)
      ? brief.structuredBrief
      : {
          overview: brief?.aiSummary || '',
          objectives: [],
          confirmedScope: [],
          unresolvedFields: [],
        };

  return {
    brief: existingBriefObj,
    summary: brief?.aiSummary || '',
    checklist: Array.isArray(brief?.checklist) ? brief.checklist : [],
    questions: Array.isArray(brief?.questions) ? brief.questions : [],
    statistics: {
      confirmed: stats.confirmed,
      unclear: stats.unclear,
      missing: stats.missing,
    },
    requirements,
    ambiguities,
    missingDecisions,
  };
}

/**
 * Normalizes a saved brief record returned from GET/PATCH /api/briefs/:id
 */
export function normalizeSavedBrief(serverBrief) {
  const raw = serverBrief?.data || serverBrief || {};
  const analysis = raw.analysis && typeof raw.analysis === 'object' ? raw.analysis : {};
  const reqs = Array.isArray(analysis.requirements) ? analysis.requirements : [];
  const ambs = Array.isArray(analysis.ambiguities) ? analysis.ambiguities : [];
  const missing = Array.isArray(analysis.missingDecisions) ? analysis.missingDecisions : [];

  const items = [
    ...reqs.map((entry, idx) => normalizePillarEntry(entry, 'confirmed', idx, 'Requirement')),
    ...ambs.map((entry, idx) => normalizePillarEntry(entry, 'unclear', idx, 'Ambiguity')),
    ...missing.map((entry, idx) => normalizePillarEntry(entry, 'missing', idx, 'Missing Decision')),
  ];

  const computed = countPillars(items);
  const stats =
    analysis.statistics && typeof analysis.statistics === 'object'
      ? {
          confirmed: Number.isFinite(Number(analysis.statistics.confirmed))
            ? Number(analysis.statistics.confirmed)
            : computed.confirmed,
          unclear: Number.isFinite(Number(analysis.statistics.unclear))
            ? Number(analysis.statistics.unclear)
            : computed.unclear,
          missing: Number.isFinite(Number(analysis.statistics.missing))
            ? Number(analysis.statistics.missing)
            : computed.missing,
        }
      : computed;

  const originalRequest = raw.originalRequest ?? raw.rawText ?? '';
  const now = new Date().toISOString();

  const aiSummary =
    (typeof raw.summary === 'string' && raw.summary.trim()) ||
    (typeof analysis.summary === 'string' && analysis.summary.trim()) ||
    `Parsed ${stats.confirmed} confirmed, ${stats.unclear} unclear, and ${stats.missing} missing item(s) with zero assumptions.`;

  const statsFromTopOrAnalysis =
    raw.statistics && typeof raw.statistics === 'object'
      ? {
          confirmed: Number.isFinite(Number(raw.statistics.confirmed))
            ? Number(raw.statistics.confirmed)
            : stats.confirmed,
          unclear: Number.isFinite(Number(raw.statistics.unclear))
            ? Number(raw.statistics.unclear)
            : stats.unclear,
          missing: Number.isFinite(Number(raw.statistics.missing))
            ? Number(raw.statistics.missing)
            : stats.missing,
        }
      : stats;

  return {
    id: raw.id || `brief-${Date.now()}`,
    title: raw.projectTitle || raw.title || deriveTitle(originalRequest),
    clientName: raw.clientName ?? 'Client Contact',
    status: raw.status || 'active',
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
    tone: raw.tone || 'professional',
    length: raw.length || 'standard',
    rawText: originalRequest,
    draftEmail: typeof raw.draftEmail === 'string' ? raw.draftEmail : null,
    aiSummary,
    statistics: statsFromTopOrAnalysis,
    items,
    checklist: Array.isArray(analysis.checklist) ? analysis.checklist : [],
    questions: Array.isArray(analysis.questions) ? analysis.questions : [],
    structuredBrief:
      analysis.brief && typeof analysis.brief === 'object' && !Array.isArray(analysis.brief)
        ? analysis.brief
        : null,
    isSaved: true,
  };
}

function normalizeAiAnalysisResponse(payload, { rawText, title, clientName, tone, length }, isGuest) {
  const data = payload?.data || payload?.analysis || payload || {};
  const reqs = Array.isArray(data.requirements) ? data.requirements : [];
  const ambs = Array.isArray(data.ambiguities) ? data.ambiguities : [];
  const missing = Array.isArray(data.missingDecisions) ? data.missingDecisions : [];

  const items = [
    ...reqs.map((entry, idx) => normalizePillarEntry(entry, 'confirmed', idx, 'Requirement')),
    ...ambs.map((entry, idx) => normalizePillarEntry(entry, 'unclear', idx, 'Ambiguity')),
    ...missing.map((entry, idx) => normalizePillarEntry(entry, 'missing', idx, 'Missing Decision')),
  ];

  const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
  const checklist = Array.isArray(data.checklist) ? data.checklist : [];
  const structuredBrief =
    data.brief && typeof data.brief === 'object' && !Array.isArray(data.brief)
      ? data.brief
      : null;

  const computed = countPillars(items);
  const stats =
    data.statistics && typeof data.statistics === 'object'
      ? {
          confirmed: Number.isFinite(Number(data.statistics.confirmed))
            ? Number(data.statistics.confirmed)
            : computed.confirmed,
          unclear: Number.isFinite(Number(data.statistics.unclear))
            ? Number(data.statistics.unclear)
            : computed.unclear,
          missing: Number.isFinite(Number(data.statistics.missing))
            ? Number(data.statistics.missing)
            : computed.missing,
        }
      : computed;

  const resolvedTitle =
    (title || '').trim() || structuredBrief?.projectTitle || structuredBrief?.title || deriveTitle(rawText);
  const resolvedClient = (clientName || '').trim() || structuredBrief?.clientName || 'Client Contact';
  const aiSummary =
    (typeof data.summary === 'string' && data.summary.trim()) ||
    `Parsed ${stats.confirmed} confirmed, ${stats.unclear} unclear, and ${stats.missing} missing item(s) with zero assumptions.`;

  const now = new Date().toISOString();
  const returnedId = !isGuest && isUuid(data.id) ? data.id : `${isGuest ? 'guest' : 'brief'}-${Date.now()}`;

  return {
    id: returnedId,
    title: resolvedTitle,
    clientName: resolvedClient,
    status: 'active',
    createdAt: now,
    updatedAt: now,
    tone,
    length,
    rawText: rawText.trim(),
    draftEmail: typeof data.draftEmail === 'string' ? data.draftEmail : null,
    aiSummary,
    statistics: stats,
    items,
    checklist,
    questions: rawQuestions,
    structuredBrief,
    isSaved: false,
    ...(isGuest ? { ephemeral: true } : {}),
  };
}

export const api = {
  /**
   * POST /api/auth/register
   * Request body: { username, email, password }
   * Success (201): { message, user: { id, username } } — NO JWT returned.
   */
  async register({ username, email, password }) {
    return request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
  },

  /**
   * POST /api/auth/login
   * Request body: { email, password }
   * Success (200): { message, user: { id, username, email }, token }
   */
  async login({ email, password }) {
    const data = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.token) {
      saveStoredSession(data.user, data.token);
    }
    return data.user;
  },

  logout() {
    saveStoredSession(null, null);
    localStorage.removeItem(AUTH_STORAGE_KEYS.briefs);
  },

  async listBriefs() {
    if (!getStoredToken()) return [];
    const localBriefs = loadStoredBriefs();
    try {
      const res = await request('/briefs');
      const list = Array.isArray(res)
        ? res
        : Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.briefs)
        ? res.data.briefs
        : Array.isArray(res.briefs)
        ? res.briefs
        : null;
      if (list) {
        const serverBriefs = list.map(normalizeSavedBrief);
        const serverIds = new Set(serverBriefs.map((b) => b.id));
        const merged = [
          ...serverBriefs,
          ...localBriefs.filter((b) => b && !serverIds.has(b.id) && b.isSaved !== false),
        ].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
        saveStoredBriefs(merged);
        return merged;
      }
    } catch {
      return localBriefs;
    }
    return localBriefs;
  },

  /**
   * GET /api/briefs/:id (JWT required)
   */
  async getBriefById(id) {
    if (getStoredToken() && isUuid(id)) {
      const res = await request(`/briefs/${id}`);
      return normalizeSavedBrief(res);
    }
    return loadStoredBriefs().find((b) => b.id === id) || null;
  },

  /**
   * POST /api/ai/analyze (public endpoint — NEVER auto-saves!)
   * Returns an unsaved analysis object; user must explicitly click "Save Brief".
   */
  async analyzeBrief({ rawText, title, clientName, tone, length }, { isGuest = false } = {}) {
    const requestBody = {
      projectTitle: (title || '').trim() || deriveTitle(rawText),
      clientName: (clientName || '').trim() || 'Client',
      requestText: rawText.trim(),
      preferences: {
        tone: tone || 'professional',
        length: length || 'standard',
      },
    };

    const res = await request('/ai/analyze', {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });

    return normalizeAiAnalysisResponse(
      res,
      { rawText, title: requestBody.projectTitle, clientName: requestBody.clientName, tone, length },
      isGuest
    );
  },

  /**
   * Explicit Save Brief action (separate from Analyze).
   * Calls POST /api/briefs/save-brief with JWT.
   */
  async saveBrief(brief, { draftEmail } = {}) {
    const emailToSave =
      typeof draftEmail === 'string' && draftEmail.trim()
        ? draftEmail
        : typeof brief.draftEmail === 'string' && brief.draftEmail.trim()
        ? brief.draftEmail
        : null;

    const payload = {
      projectTitle: (brief.title || '').trim() || deriveTitle(brief.rawText || ''),
      clientName: (brief.clientName || '').trim() || null,
      originalRequest: (brief.rawText || '').trim(),
      analysis: buildAnalysisPayload(brief),
      draftEmail: emailToSave,
    };

    const res = await request('/briefs/save-brief', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const serverRow = res?.data || res || {};
    const saved = {
      ...brief,
      id: serverRow.id || brief.id,
      title: serverRow.projectTitle || payload.projectTitle,
      clientName: serverRow.clientName ?? payload.clientName ?? 'Client Contact',
      status: serverRow.status || 'active',
      createdAt: serverRow.createdAt || brief.createdAt || new Date().toISOString(),
      updatedAt: serverRow.updatedAt || serverRow.createdAt || new Date().toISOString(),
      draftEmail: emailToSave,
      isSaved: true,
    };
    const existing = loadStoredBriefs();
    saveStoredBriefs([saved, ...existing.filter((b) => b.id !== saved.id)]);
    return saved;
  },

  /**
   * PATCH /api/briefs/:id (JWT required — authenticated users only)
   */
  async updateBrief(id, patch, { isGuest = false } = {}) {
    if (isGuest) return null;

    if (getStoredToken() && isUuid(id)) {
      const payload = {};
      if (patch.projectTitle !== undefined) payload.projectTitle = patch.projectTitle;
      if (patch.clientName !== undefined) payload.clientName = patch.clientName;
      if (patch.originalRequest !== undefined) payload.originalRequest = patch.originalRequest;
      if (patch.analysis !== undefined) payload.analysis = patch.analysis;
      if (patch.draftEmail !== undefined) payload.draftEmail = patch.draftEmail;

      if (Object.keys(payload).length > 0) {
        const res = await request(`/briefs/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        const updatedBrief = normalizeSavedBrief(res);
        const existing = loadStoredBriefs();
        const next = existing.some((b) => b.id === id)
          ? existing.map((b) => (b.id === id ? updatedBrief : b))
          : [updatedBrief, ...existing];
        saveStoredBriefs(next);
        return updatedBrief;
      }
    }

    const existing = loadStoredBriefs();
    const updated = existing.map((b) => {
      if (b.id !== id) return b;
      return {
        ...b,
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.projectTitle !== undefined ? { title: patch.projectTitle } : {}),
        ...(patch.clientName !== undefined ? { clientName: patch.clientName ?? '' } : {}),
        ...(patch.rawText !== undefined ? { rawText: patch.rawText } : {}),
        ...(patch.originalRequest !== undefined ? { rawText: patch.originalRequest } : {}),
        ...(patch.draftEmail !== undefined ? { draftEmail: patch.draftEmail } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.tone !== undefined ? { tone: patch.tone } : {}),
        ...(patch.length !== undefined ? { length: patch.length } : {}),
        updatedAt: new Date().toISOString(),
      };
    });
    saveStoredBriefs(updated);
    return updated.find((b) => b.id === id) || null;
  },

  async deleteBrief(id, { isGuest = false } = {}) {
    if (isGuest) return [];
    if (getStoredToken() && isUuid(id)) {
      try {
        await request(`/briefs/${id}`, { method: 'DELETE' });
      } catch {
        // remove from local view if remote delete route isn't implemented
      }
    }
    const existing = loadStoredBriefs();
    const next = existing.filter((b) => b.id !== id);
    saveStoredBriefs(next);
    return next;
  },

  async generateDraft(brief, options) {
    return generateEmailDraft(brief, options);
  },
};
