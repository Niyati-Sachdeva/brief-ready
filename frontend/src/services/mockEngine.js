// Zero-assumption local analyzer & dynamic email draft generator.
// Mirrors the exact data contract expected from the Node.js + Gemini API backend
// so the frontend is fully interactive before/without the backend running.

const VAGUE_PATTERNS = [
  { regex: /\b(modern|clean|cleaner|sleek|amazing|beautiful|colorful|gen-z|minimal|aesthetic|stunning|awesome)\b/i, category: 'Design Direction', label: 'Subjective visual description', question: 'Do you have brand guidelines, Figma files, or 1–2 reference sites showing the exact visual style you prefer?' },
  { regex: /\b(super fast|fast|quick|snappy|scalable|high performance|blazing|smooth)\b/i, category: 'Performance', label: 'Unquantified performance expectation', question: 'What concrete speed or traffic targets do you expect (e.g., concurrent users, Lighthouse score, or response time)?' },
  { regex: /\b(budget is good|good budget|decent budget|reasonable|affordable|cheap|flexible budget|open budget|not too expensive|fair price|within budget|you can tell me|u can tell me|quote me|lump\s?sum)\b/i, category: 'Budget', label: 'Undefined or non-numeric budget description', question: 'Could you share a target numeric budget range (or confirm whether you prefer fixed lump-sum vs. milestone pricing)?' },
  { regex: /\b(\d+\s*(?:day|days|week|weeks|month|months)\s*if possible|asap|soon|sometime next month|next month|maybe next week|whenever|probably q[1-4]|no rush|urgent|if possible)\b/i, category: 'Timeline', label: 'Flexible or conditional target timeline', question: 'Is this timeline a hard deadline or a flexible target, and what is your MVP cutoff if scope needs phasing?' },
  { regex: /\b(maybe|possibly|nice to have|might want|could also|eventually|somehow|sort of|kind of|later on)\b/i, category: 'Optional Scope', label: 'Tentative / optional feature mention', question: 'Should this be included in the initial MVP launch, or scoped separately as a phase-2 enhancement?' },
  { regex: /\b(secure|security is very important|safe|protected|private)\b/i, category: 'Security', label: 'Broad security requirement without specs', question: 'Are there specific security requirements you need (e.g., 2FA/SSO, role-based access, audit logs, or compliance standards)?' },
];

const CONFIRMED_PATTERNS = [
  { regex: /\b(login|sign up|signup|sign in|authentication|auth|google oauth|oauth|sso|email login|otp)\b/i, category: 'Authentication', title: 'User account authentication flow' },
  { regex: /\b(stripe|razorpay|upi|paypal|checkout|payment|payments|pay online|billing|subscription|paid)\b/i, category: 'Payments', title: 'Online payment / billing integration' },
  { regex: /\b(admin|admin dashboard|dashboard|cms|backoffice|manage products|inventory)\b/i, category: 'Admin Panel', title: 'Admin dashboard & management panel' },
  { regex: /\b(mobile|responsive|ios|android|tablet|web app|website|portal|landing page|app)\b/i, category: 'Platform', title: 'Target platform / application type' },
  { regex: /\b(cart|checkout|products|catalog|orders|store|e-commerce|ecommerce|shop)\b/i, category: 'E-commerce', title: 'Storefront & ordering workflow' },
  { regex: /\b(qr|ticket|register|registration|schedule|scan|event|attendees)\b/i, category: 'Event Flow', title: 'Event registration & ticketing workflow' },
  { regex: /\b(meditation|journal|journaling|therapeutic|therapy|sessions?|wellness|fitness|workout|tracker|streak|habit|reminders?)\b/i, category: 'Core Features', title: 'Requested domain-specific user features' },
  { regex: /\b(kanban|task|milestone|comment|approve|time tracking|notification|notifications|chat|email)\b/i, category: 'Workflow Features', title: 'Requested functional workflow module' },
  { regex: /\b(slack|notion|whatsapp|zapier|google sheets|api|webhook|crm|analytics)\b/i, category: 'Integrations', title: 'Third-party integration mentioned' },
  { regex: /\b(\d[\d,]*\s*(?:users|students|clients|team members|employees|customers|members|products|skus|pages))\b/i, category: 'Scale', title: 'Explicit audience or scale indicator' },
  { regex: /\b(\d+\s*(?:day|days|week|weeks|month|months))\b/i, category: 'Timeline', title: 'Target build duration mentioned' },
];

const MISSING_CHECKS = [
  {
    id: 'miss-budget',
    check: /\b(\$|₹|usd|inr|rs\.?|budget|k\b|dollars|rupees|eur|€|£|lump\s?sum)\b/i,
    category: 'Budget',
    title: 'Explicit budget range not specified',
    detail: 'No numeric budget or investment bracket was mentioned in the request.',
    question: 'What budget range have you set aside for this project (design, development, and deployment)?',
  },
  {
    id: 'miss-deadline',
    check: /\b(january|february|march|april|may|june|july|august|september|october|november|december|deadline|launch date|by \d{1,2}|q[1-4]\s*20\d{2}|20\d{2}-\d{2}-\d{2}|\d+\s*(?:day|days|week|weeks|month|months))\b/i,
    category: 'Timeline',
    title: 'Firm delivery deadline not stated',
    detail: 'No specific calendar date, build duration, or milestone schedule is defined.',
    question: 'Do you have a fixed target launch date or key milestones we should plan around?',
  },
  {
    id: 'miss-assets',
    check: /\b(figma|wireframe|design file|brand kit|logo|style guide|mockups|brand guidelines)\b/i,
    category: 'Design Assets',
    title: 'Existing design files & brand assets unknown',
    detail: 'Unclear whether UI/UX design, logo, and copywriting are ready or need to be created.',
    question: 'Will you provide finalized Figma designs, branding assets, and copy, or should UI/UX design be included in our quote?',
  },
  {
    id: 'miss-hosting',
    check: /\b(aws|vercel|netlify|render|railway|heroku|digitalocean|hosting|domain|deployment|server|docker|postgres|supabase|firebase)\b/i,
    category: 'Infrastructure',
    title: 'Hosting, domain & maintenance ownership missing',
    detail: 'No mention of where the app will be hosted, who owns cloud accounts, or post-launch support needs.',
    question: 'Do you already have a domain/hosting provider and preferred tech stack, and will you need ongoing maintenance after launch?',
  },
  {
    id: 'miss-roles',
    check: /\b(role|roles|permission|admin|volunteer|staff|owner|viewer|editor|moderator|multi-tenant)\b/i,
    category: 'Access Control',
    title: 'User roles & permissions matrix not defined',
    detail: 'Different user types and what each role can view/edit are not explicitly listed.',
    question: 'What distinct user roles will use the system (e.g., Customer, Staff, Admin), and what permissions should each role have?',
  },
];

function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);
}

function snapWordSlice(text, startIdx, endIdx) {
  let start = Math.max(0, startIdx);
  let end = Math.min(text.length, endIdx);
  // Move start backward/forward so we never chop a word in half
  while (start > 0 && !/\s/.test(text[start - 1]) && startIdx - start < 24) {
    start -= 1;
  }
  while (end < text.length && !/\s/.test(text[end]) && end - endIdx < 24) {
    end += 1;
  }
  return text.slice(start, end).replace(/^[,.;:\s]+|[,.;:\s]+$/g, '');
}

function extractPhrase(sentence, regex) {
  const match = sentence.match(regex);
  if (!match) return snapWordSlice(sentence, 0, Math.min(sentence.length, 90));
  const idx = match.index ?? 0;
  return snapWordSlice(sentence, idx - 22, idx + match[0].length + 28);
}

export function deriveTitle(rawText) {
  const clean = rawText.trim();
  if (!clean) return 'Untitled Client Brief';
  const lower = clean.toLowerCase();
  if (lower.includes('e-commerce') || lower.includes('ecommerce') || lower.includes('coffee') || lower.includes('store')) {
    return 'E-commerce Website';
  }
  if (lower.includes('event') || lower.includes('fest') || lower.includes('ticket')) {
    return 'Event Registration App';
  }
  if (lower.includes('portfolio')) return 'Portfolio Website';
  if (lower.includes('chatbot') || lower.includes('ai ')) return 'AI Chatbot Project';
  if (lower.includes('portal') || lower.includes('task manager') || lower.includes('kanban')) {
    return 'Client Portal & Task Manager';
  }
  const words = clean.replace(/[^a-zA-Z0-9\s]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 5);
  return words.join(' ') || 'Untitled Client Brief';
}

export function analyzeBriefLocally({ rawText, title, clientName, tone = 'professional', length = 'standard' }) {
  const text = rawText.trim();
  const sentences = splitSentences(text);
  const items = [];
  const usedConfirmedCats = new Set();
  const usedCitations = new Set();

  // Check if a timeline duration/date exists so we don't flag both Unclear/Confirmed Timeline AND Missing Timeline
  const hasAnyTimeline = /\b(\d+\s*(?:day|days|week|weeks|month|months)|january|february|march|april|may|june|july|august|september|october|november|december|deadline|launch date|by \d{1,2}|q[1-4]\s*20\d{2}|20\d{2}-\d{2}-\d{2})\b/i.test(text);
  const hasAnyBudgetMention = /\b(budget|lump\s?sum|\$|₹|usd|inr|rs\.?|dollars|rupees|eur|€|£)\b/i.test(text);
  const hasNumericBudget = /\b(\$\s?\d|₹\s?\d|\d+\s?(?:k|usd|inr|rs|dollars|rupees|eur|€|£))\b/i.test(text);

  // Extract Confirmed items verbatim from client text
  for (const sentence of sentences) {
    for (const rule of CONFIRMED_PATTERNS) {
      if (usedConfirmedCats.has(rule.category)) continue;
      if (rule.regex.test(sentence)) {
        // If timeline is qualified with "if possible" / "maybe", let Unclear handle it instead of Confirmed
        if (rule.category === 'Timeline' && /\b(if possible|maybe|probably|roughly|around|hopefully)\b/i.test(sentence)) {
          continue;
        }
        const citation = extractPhrase(sentence, rule.regex);
        if (citation && !usedCitations.has(citation.toLowerCase())) {
          usedConfirmedCats.add(rule.category);
          usedCitations.add(citation.toLowerCase());
          items.push({
            id: `c-${items.length + 1}`,
            pillar: 'confirmed',
            category: rule.category,
            title: rule.title,
            citation,
            detail: `Explicitly stated in the client message under ${rule.category.toLowerCase()}.`,
          });
        }
      }
    }
  }

  // Extract Unclear items verbatim from client text
  const usedUnclearCats = new Set();
  for (const sentence of sentences) {
    for (const rule of VAGUE_PATTERNS) {
      if (usedUnclearCats.has(rule.category)) continue;
      if (rule.regex.test(sentence)) {
        const citation = extractPhrase(sentence, rule.regex);
        if (citation) {
          usedUnclearCats.add(rule.category);
          items.push({
            id: `u-${items.length + 1}`,
            pillar: 'unclear',
            category: rule.category,
            title: rule.label,
            citation,
            detail: `Uses subjective or unfixed language ("${citation}") without concrete acceptance criteria.`,
            question: rule.question,
          });
        }
      }
    }
  }

  // If budget or lump-sum is mentioned without a numeric amount, flag it as Unclear (not Missing)
  if (hasAnyBudgetMention && !hasNumericBudget && !usedUnclearCats.has('Budget')) {
    const budgetSentence = sentences.find((s) => /\b(budget|lump\s?sum)\b/i.test(s)) || text;
    const citation = extractPhrase(budgetSentence, /\b(budget|lump\s?sum)\b/i);
    usedUnclearCats.add('Budget');
    items.push({
      id: `u-${items.length + 1}`,
      pillar: 'unclear',
      category: 'Budget',
      title: 'Budget mentioned without numeric range',
      citation,
      detail: `Client references budget/pricing ("${citation}") without stating an actual figure or range.`,
      question: 'What exact budget range or lump-sum cap have you allocated for this project?',
    });
  }

  // Ensure at least 1 confirmed item if text has content
  if (!items.some((i) => i.pillar === 'confirmed') && sentences.length > 0) {
    const first = snapWordSlice(sentences[0], 0, Math.min(sentences[0].length, 90));
    items.unshift({
      id: 'c-1',
      pillar: 'confirmed',
      category: 'Initial Request',
      title: 'Project request submitted for scoping',
      citation: first,
      detail: 'High-level goal mentioned by the client; technical specifics still need validation.',
    });
  }

  // Check Missing critical technical/project specs (zero citation — not present in source)
  for (const rule of MISSING_CHECKS) {
    if (rule.id === 'miss-deadline' && hasAnyTimeline) continue;
    if (rule.id === 'miss-budget' && hasAnyBudgetMention) continue;
    if (!rule.check.test(text)) {
      items.push({
        id: `m-${items.length + 1}`,
        pillar: 'missing',
        category: rule.category,
        title: rule.title,
        citation: null,
        detail: rule.detail,
        question: rule.question,
      });
    }
  }

  const counts = countPillars(items);
  const resolvedTitle = (title || '').trim() || deriveTitle(text);
  const aiSummary = `Parsed ${counts.confirmed} confirmed requirement${counts.confirmed === 1 ? '' : 's'}, ${counts.unclear} unclear phrase${counts.unclear === 1 ? '' : 's'}, and ${counts.missing} missing critical detail${counts.missing === 1 ? '' : 's'} with zero assumptions. Recommend confirming the open questions below before estimating effort or writing code.`;

  return {
    id: `brief-${Date.now()}`,
    title: resolvedTitle,
    clientName: (clientName || '').trim() || 'Client Contact',
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tone,
    length,
    rawText: text,
    aiSummary,
    items,
  };
}

export function countPillars(items = []) {
  return items.reduce(
    (acc, item) => {
      if (item.pillar === 'confirmed') acc.confirmed += 1;
      else if (item.pillar === 'unclear') acc.unclear += 1;
      else if (item.pillar === 'missing') acc.missing += 1;
      return acc;
    },
    { confirmed: 0, unclear: 0, missing: 0 }
  );
}

export function getBriefCounts(brief) {
  const computed = countPillars(brief?.items || []);
  const s = brief?.statistics;
  if (s && typeof s === 'object') {
    return {
      confirmed: Number.isFinite(Number(s.confirmed)) ? Number(s.confirmed) : computed.confirmed,
      unclear: Number.isFinite(Number(s.unclear)) ? Number(s.unclear) : computed.unclear,
      missing: Number.isFinite(Number(s.missing)) ? Number(s.missing) : computed.missing,
    };
  }
  return computed;
}

const GENERIC_CATEGORY_NAMES = new Set([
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

export function getSpecificItemLabel(item) {
  const rawCat = String(item?.category || '').trim();
  if (rawCat && !GENERIC_CATEGORY_NAMES.has(rawCat.toLowerCase())) {
    return rawCat;
  }
  const source = `${item?.title || ''} ${item?.detail || ''} ${item?.question || ''}`;
  if (/\b(deadline|timeline|launch date|delivery|schedule|milestone|days|weeks|months|duration|time\s?frame)\b/i.test(source)) return 'Deadline & Timeline';
  if (/\b(budget|cost|price|pricing|fee|lump\s?sum|quote|spend|invest)\b/i.test(source)) return 'Budget';
  if (/\b(stripe|razorpay|upi|paypal|gateway|checkout|refund|billing|subscription|invoice|tax|gst)\b/i.test(source)) return 'Payments & Tax';
  if (/\b(login|sign\s?up|auth|oauth|sso|otp|2fa|password|verification)\b/i.test(source)) return 'Authentication';
  if (/\b(role|roles|permission|rbac|admin|access control|volunteer|staff|tenant)\b/i.test(source)) return 'User Roles & Permissions';
  if (/\b(figma|design|wireframe|brand|logo|ui\/ux|theme|color|aesthetic|mockup|copywriting|asset)\b/i.test(source)) return 'Design Assets';
  if (/\b(host|hosting|domain|deploy|deployment|aws|vercel|server|cloud|database|postgres|storage|maintenance|support|sla)\b/i.test(source)) return 'Hosting & Deployment';
  if (/\b(security|encrypt|compliance|gdpr|soc\s?2|privacy|audit)\b/i.test(source)) return 'Security';
  if (/\b(slack|notion|whatsapp|api|webhook|integrat|sync|third[- ]party|analytics|crm)\b/i.test(source)) return 'Integrations';
  if (/\b(speed|fast|performance|lighthouse|latency|load|traffic|concurrent|scale|users|sku|volume)\b/i.test(source)) return 'Scale & Performance';
  if (/\b(shipping|delivery zone|carrier|warehouse|inventory|variant)\b/i.test(source)) return 'Shipping & Catalog';
  if (/\b(mobile|ios|android|responsive|browser|offline|platform|device|web app)\b/i.test(source)) return 'Platform & Devices';
  if (/\b(notification|push|email|sms|alert|reminder)\b/i.test(source)) return 'Notifications';
  if (/\b(content|cms|upload|file type|size limit|version|video|media)\b/i.test(source)) return 'Content & Files';
  if (/\b(scope|mvp|phase|priority|optional|nice to have)\b/i.test(source)) return 'MVP Scope';

  const cleanTitle = String(item?.title || '').trim();
  const isPlaceholder = /^(missing decision|ambiguity|requirement)\s*#?\d*$/i.test(cleanTitle);
  if (cleanTitle && !isPlaceholder) {
    return cleanTitle.length > 32 ? `${cleanTitle.slice(0, 32).replace(/\s+\S*$/, '')}…` : cleanTitle;
  }
  return item?.pillar === 'missing' ? 'Additional Project Detail' : 'Scope Clarification';
}

export function generateEmailDraft(brief, { tone = 'professional', length = 'standard', includedIds } = {}) {
  if (!brief) return { subject: '', body: '' };
  const confirmed = brief.items.filter((i) => i.pillar === 'confirmed');
  const openItems = brief.items.filter((i) => {
    if (i.pillar === 'confirmed') return false;
    if (Array.isArray(includedIds)) return includedIds.includes(i.id);
    return true;
  });

  const firstName = (brief.clientName || 'there').split(/[\s—–-]+/)[0] || 'there';
  const greetingName = firstName.toLowerCase() === 'client' ? 'there' : firstName;

  const subjectMap = {
    professional: `Quick Clarifications for ${brief.title} Scope`,
    friendly: `Excited about ${brief.title}! A few quick questions`,
    direct: `${brief.title} — Open Questions Before Scoping`,
  };
  const subject = subjectMap[tone] || subjectMap.professional;

  const confirmedSummary =
    confirmed.length > 0
      ? confirmed
          .slice(0, 4)
          .map((c) => `- ${c.title}`)
          .join('\n')
      : '- Initial project overview reviewed';

  const questionLines =
    openItems.length > 0
      ? openItems.map((item, idx) => {
          const label = getSpecificItemLabel(item);
          const rawTitle = String(item.title || '').trim();
          const isPlaceholderTitle = /^(missing decision|ambiguity|requirement)\s*#?\d*$/i.test(rawTitle);
          const cleanTitle = isPlaceholderTitle ? '' : rawTitle;
          const cleanedTopic = cleanTitle
            .replace(/\s+(?:not specified|not stated|not defined|not mentioned|missing|unknown|undefined|unclear)\.?$/i, '')
            .replace(/^(?:missing|no|undefined|unfixed|unspecified|explicit)\s+/i, '')
            .trim();
          const topicPhrase = cleanedTopic
            ? `${cleanedTopic.charAt(0).toLowerCase()}${cleanedTopic.slice(1)}`
            : label.toLowerCase();
          const rawQ = String(item.question || '').trim();
          const hasUsefulQuestion =
            rawQ &&
            !/^Could you clarify details around /i.test(rawQ) &&
            !/missing decision\s*#\d+/i.test(rawQ) &&
            !/ambiguity\s*#\d+/i.test(rawQ);
          const baseQ = hasUsefulQuestion
            ? rawQ
            : item.pillar === 'missing'
            ? `Could you confirm ${topicPhrase}?`
            : `Could you clarify what you have in mind for ${topicPhrase}?`;

          if (length === 'short') {
            return `${idx + 1}. ${label}: ${baseQ}`;
          }
          if (length === 'long') {
            const refNote = item.citation ? ` (you mentioned "${item.citation}")` : '';
            const statusHint = item.pillar === 'missing' ? ' (not yet specified)' : '';
            return `${idx + 1}. ${cleanTitle || label}${statusHint}${refNote}\n   ${baseQ}\n   Why this helps: ${item.detail}`;
          }
          const refTag = item.citation ? ` (re: "${item.citation}")` : '';
          return `${idx + 1}. ${label}: ${baseQ}${refTag}`;
        })
      : Array.isArray(brief.questions) && brief.questions.length > 0
      ? brief.questions.map((q, idx) => {
          const text = typeof q === 'string' ? q : q?.question || q?.text || q?.title || '';
          return `${idx + 1}. ${text}`;
        })
      : [];

  const questionsBlock =
    questionLines.length > 0
      ? questionLines.join(length === 'long' ? '\n\n' : '\n')
      : 'Everything looks clear for now — no additional open questions selected.';

  if (tone === 'friendly') {
    if (length === 'short') {
      return {
        subject,
        body: `Hi ${greetingName},\n\nThanks so much for sending over the details for ${brief.title}! To make sure we quote accurately and hit the ground running, could you share a quick note on:\n\n${questionsBlock}\n\nHappy to jump on a quick 15-min call if that's easier!\n\nBest,\nYour Name`,
      };
    }
    if (length === 'long') {
      return {
        subject,
        body: `Hi ${greetingName},\n\nThanks a ton for reaching out about ${brief.title} — this sounds like a really fun build and I'd love to help bring it to life!\n\nFrom your note, here's what I've got locked in so far:\n${confirmedSummary}\n\nBefore I put together an accurate timeline and estimate (so there are zero surprises down the road), I jotted down a few quick clarifications:\n\n${questionsBlock}\n\nNo need to write an essay — even rough thoughts or quick links help a lot. We can also hop on a quick 15-minute call this week if you'd rather talk it through.\n\nLooking forward to your reply!\n\nWarmly,\nYour Name`,
      };
    }
    return {
      subject,
      body: `Hi ${greetingName},\n\nThanks for sharing the overview for ${brief.title}! It sounds like a great project.\n\nHere's what I've noted as confirmed so far:\n${confirmedSummary}\n\nBefore I prepare a tailored proposal, could you help clarify a few quick points?\n\n${questionsBlock}\n\nFeel free to reply inline or let me know if a quick 15-minute call works better.\n\nBest,\nYour Name`,
    };
  }

  if (tone === 'direct') {
    if (length === 'short') {
      return {
        subject,
        body: `Hi ${greetingName},\n\nReviewed the ${brief.title} request. Please confirm the following so I can finalize scope and pricing:\n\n${questionsBlock}\n\nThanks,\nYour Name`,
      };
    }
    if (length === 'long') {
      return {
        subject,
        body: `Hi ${greetingName},\n\nI reviewed your ${brief.title} request. To avoid assumptions and scope creep, I separated what is confirmed from what still needs input.\n\nConfirmed scope:\n${confirmedSummary}\n\nRequired clarifications:\n\n${questionsBlock}\n\nOnce you confirm these items, I will send a fixed scope breakdown, milestone timeline, and cost estimate.\n\nBest,\nYour Name`,
      };
    }
    return {
      subject,
      body: `Hi ${greetingName},\n\nConfirmed from your message:\n${confirmedSummary}\n\nOpen items needed before estimating ${brief.title}:\n\n${questionsBlock}\n\nReply with short answers and I'll turn around the proposal promptly.\n\nThanks,\nYour Name`,
    };
  }

  // Professional (default)
  if (length === 'short') {
    return {
      subject,
      body: `Hello ${greetingName},\n\nThank you for sharing the requirements for ${brief.title}. Before I prepare the scope and estimate, could you please confirm:\n\n${questionsBlock}\n\nOnce confirmed, I will follow up with a clear proposal and timeline.\n\nBest regards,\nYour Name`,
    };
  }
  if (length === 'long') {
    return {
      subject,
      body: `Hello ${greetingName},\n\nThank you for sending over the details for ${brief.title}. I have carefully reviewed your message to ensure our estimate reflects your exact goals without making unverified assumptions.\n\nWhat I have confirmed from your brief:\n${confirmedSummary}\n\nTo finalize the technical scope, architecture, and delivery schedule, could you please clarify the points below?\n\n${questionsBlock}\n\nYour input on these items will help prevent miscommunication and allow me to send over an accurate milestone plan and transparent quote. I am also happy to walk through these together on a brief 15–20 minute discovery call.\n\nThank you, and I look forward to collaborating.\n\nBest regards,\nYour Name`,
    };
  }
  return {
    subject,
    body: `Hello ${greetingName},\n\nThank you for sharing your request for ${brief.title}. I have reviewed your notes and highlighted what is already confirmed versus a few areas that would benefit from clarification before we lock in the scope.\n\nConfirmed so far:\n${confirmedSummary}\n\nOpen questions:\n\n${questionsBlock}\n\nOnce you share your thoughts on the items above, I will prepare a clear timeline and cost estimate. Please let me know if you prefer to discuss these over a quick call.\n\nBest regards,\nYour Name`,
  };
}
