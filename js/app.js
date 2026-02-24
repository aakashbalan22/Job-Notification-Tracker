/**
 * Job Notification Tracker — Preferences, Match Score, Filters
 */

const PREF_STORAGE = 'jobTrackerPreferences';
const SAVED_STORAGE = 'job-notification-saved';

const DEFAULT_PREFS = {
  roleKeywords: '',
  preferredLocations: [],
  preferredMode: [],
  experienceLevel: '',
  skills: '',
  minMatchScore: 40
};

function getPreferences() {
  try {
    const raw = localStorage.getItem(PREF_STORAGE);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return { ...DEFAULT_PREFS, ...p };
  } catch {
    return null;
  }
}

function savePreferences(prefs) {
  localStorage.setItem(PREF_STORAGE, JSON.stringify(prefs));
}

function getSavedIds() {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function toggleSaved(id) {
  const ids = getSavedIds();
  const idx = ids.indexOf(id);
  if (idx >= 0) ids.splice(idx, 1);
  else ids.push(id);
  localStorage.setItem(SAVED_STORAGE, JSON.stringify(ids));
  return ids.includes(id);
}

function parseKeywords(str) {
  return (str || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function parseSkills(str) {
  return parseKeywords(str);
}

/**
 * Match score engine — exact rules from spec:
 * +25 roleKeyword in job.title
 * +15 roleKeyword in job.description
 * +15 job.location in preferredLocations
 * +10 job.mode in preferredMode
 * +10 job.experience matches experienceLevel
 * +15 overlap job.skills and user skills
 * +5 postedDaysAgo <= 2
 * +5 source is LinkedIn
 * Cap at 100
 */
function computeMatchScore(job, prefs) {
  if (!prefs) return 0;
  let score = 0;

  const roleKws = parseKeywords(prefs.roleKeywords);
  const userSkills = parseSkills(prefs.skills);
  const title = (job.title || '').toLowerCase();
  const desc = (job.description || '').toLowerCase();

  if (roleKws.length) {
    const inTitle = roleKws.some((kw) => title.includes(kw));
    if (inTitle) score += 25;
    const inDesc = roleKws.some((kw) => desc.includes(kw));
    if (inDesc) score += 15;
  }

  const locs = prefs.preferredLocations || [];
  if (locs.length && locs.includes(job.location)) score += 15;

  const modes = prefs.preferredMode || [];
  if (modes.length && modes.includes(job.mode)) score += 10;

  if (prefs.experienceLevel && job.experience === prefs.experienceLevel) score += 10;

  const jobSkills = (job.skills || []).map((s) => String(s).toLowerCase());
  if (userSkills.length && jobSkills.some((js) => userSkills.includes(js))) score += 15;

  if ((job.postedDaysAgo ?? 99) <= 2) score += 5;

  if ((job.source || '').toLowerCase() === 'linkedin') score += 5;

  return Math.min(100, score);
}

function getMatchBadgeClass(score) {
  if (score >= 80) return 'match-badge match-badge--high';
  if (score >= 60) return 'match-badge match-badge--medium';
  if (score >= 40) return 'match-badge match-badge--neutral';
  return 'match-badge match-badge--low';
}

function extractSalaryNumeric(range) {
  if (!range) return 0;
  const m = range.match(/[\d.]+/g);
  if (!m) return 0;
  const nums = m.map(Number).filter((n) => n > 0);
  return nums.length ? Math.max(...nums) : 0;
}

function filterAndSortJobs(jobs, filters, prefs, showOnlyMatches) {
  let result = [...jobs].map((j) => ({
    ...j,
    matchScore: computeMatchScore(j, prefs)
  }));

  const minScore = (prefs && prefs.minMatchScore) ?? 40;
  if (showOnlyMatches && prefs) {
    result = result.filter((j) => j.matchScore >= minScore);
  }

  const q = (filters.keyword || '').trim().toLowerCase();
  if (q) {
    result = result.filter(
      (j) =>
        (j.title || '').toLowerCase().includes(q) ||
        (j.company || '').toLowerCase().includes(q)
    );
  }
  if (filters.location) {
    result = result.filter((j) => j.location === filters.location);
  }
  if (filters.mode) {
    result = result.filter((j) => j.mode === filters.mode);
  }
  if (filters.experience) {
    result = result.filter((j) => j.experience === filters.experience);
  }
  if (filters.source) {
    result = result.filter((j) => j.source === filters.source);
  }

  const sortBy = filters.sort || 'latest';
  if (sortBy === 'latest') {
    result.sort((a, b) => (a.postedDaysAgo ?? 99) - (b.postedDaysAgo ?? 99));
  } else if (sortBy === 'match') {
    result.sort((a, b) => b.matchScore - a.matchScore);
  } else if (sortBy === 'salary') {
    result.sort((a, b) => extractSalaryNumeric(b.salaryRange) - extractSalaryNumeric(a.salaryRange));
  }

  return result;
}

function getFilterOptions(jobs) {
  const locations = [...new Set(jobs.map((j) => j.location).filter(Boolean))].sort();
  const modes = [...new Set(jobs.map((j) => j.mode).filter(Boolean))].sort();
  const experiences = [...new Set(jobs.map((j) => j.experience).filter(Boolean))].sort();
  const sources = [...new Set(jobs.map((j) => j.source).filter(Boolean))].sort();
  return { locations, modes, experiences, sources };
}

/**
 * Digest engine — top 10 jobs by matchScore desc, postedDaysAgo asc
 */
function getTodayDateString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDigestStorageKey(dateStr) {
  return `jobTrackerDigest_${dateStr}`;
}

function getDigestForToday() {
  const key = getDigestStorageKey(getTodayDateString());
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function generateDigest(jobs, prefs) {
  if (!jobs || !jobs.length || !prefs) return null;

  const scored = jobs.map((j) => ({
    ...j,
    matchScore: computeMatchScore(j, prefs)
  }));

  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    return (a.postedDaysAgo ?? 99) - (b.postedDaysAgo ?? 99);
  });

  const top10 = scored.slice(0, 10);
  const digest = {
    date: getTodayDateString(),
    jobs: top10
  };

  localStorage.setItem(getDigestStorageKey(digest.date), JSON.stringify(digest));
  return digest;
}

function generateOrLoadDigest(jobs, prefs) {
  const existing = getDigestForToday();
  if (existing && existing.jobs && existing.jobs.length) return existing;
  return generateDigest(jobs, prefs);
}

function formatDigestPlainText(digest) {
  if (!digest || !digest.jobs || !digest.jobs.length) return '';

  const lines = [
    'Top 10 Jobs For You — 9AM Digest',
    `Date: ${digest.date}`,
    '',
    ...digest.jobs.map((j, i) => {
      const parts = [
        `${i + 1}. ${j.title} at ${j.company}`,
        `   ${j.location} • ${j.mode} • ${j.experience} • Match: ${j.matchScore}`,
        `   ${j.applyUrl || ''}`
      ];
      return parts.join('\n');
    }),
    '',
    'This digest was generated based on your preferences.'
  ];

  return lines.join('\n');
}

function formatDigestMailtoBody(digest) {
  return encodeURIComponent(formatDigestPlainText(digest));
}

/**
 * Test checklist — jobTrackerTestStatus
 */
const TEST_STORAGE = 'jobTrackerTestStatus';

const TEST_ITEMS = [
  { id: 'preferences_persist', label: 'Preferences persist after refresh', tooltip: 'Save preferences on /settings, refresh, confirm form is prefilled.' },
  { id: 'match_score', label: 'Match score calculates correctly', tooltip: 'Set role keywords, check job cards show scores. Compare with spec rules.' },
  { id: 'show_matches_toggle', label: '"Show only matches" toggle works', tooltip: 'Enable toggle on dashboard, confirm only jobs above threshold show.' },
  { id: 'save_job_persist', label: 'Save job persists after refresh', tooltip: 'Save a job on dashboard, refresh, check it appears on /saved.' },
  { id: 'apply_new_tab', label: 'Apply opens in new tab', tooltip: 'Click Apply on a job card, confirm link opens in new tab.' },
  { id: 'status_update_persist', label: 'Status update persists after refresh', tooltip: 'Change job status (Applied/Rejected/Selected), refresh, confirm status remains.' },
  { id: 'status_filter', label: 'Status filter works correctly', tooltip: 'Use status dropdown on dashboard, confirm filtered jobs match selected status.' },
  { id: 'digest_top_10', label: 'Digest generates top 10 by score', tooltip: 'Generate digest, confirm 10 jobs sorted by match score.' },
  { id: 'digest_persist', label: 'Digest persists for the day', tooltip: 'Generate digest, refresh page, confirm digest loads without regenerate.' },
  { id: 'no_console_errors', label: 'No console errors on main pages', tooltip: 'Visit /, /dashboard, /saved, /digest, /settings. Check console (F12) for errors.' }
];

function getTestStatus() {
  try {
    const raw = localStorage.getItem(TEST_STORAGE);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setTestItem(id, checked) {
  const status = getTestStatus();
  status[id] = !!checked;
  localStorage.setItem(TEST_STORAGE, JSON.stringify(status));
}

function getTestPassedCount() {
  const status = getTestStatus();
  return TEST_ITEMS.filter((item) => status[item.id]).length;
}

function areAllTestsPassed() {
  return getTestPassedCount() === TEST_ITEMS.length;
}

function clearTestStatus() {
  localStorage.removeItem(TEST_STORAGE);
}
