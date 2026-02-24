/**
 * Job Notification Tracker — Router and Page Renderers
 */

const LOCATIONS = ['Bangalore', 'Bengaluru', 'Chennai', 'Delhi NCR', 'Gurgaon', 'Hyderabad', 'Mumbai', 'Noida', 'Pune', 'Remote'];
const MODES = ['Remote', 'Hybrid', 'Onsite'];
const EXPERIENCES = ['Fresher', '0-1', '1-3', '3-5'];

let dashboardState = {
  keyword: '',
  location: '',
  mode: '',
  experience: '',
  source: '',
  sort: 'latest',
  showOnlyMatches: false
};

let keywordDebounce;

function getCurrentPath() {
  const hash = window.location.hash.slice(1);
  const path = (hash || '/').split('?')[0];
  return path || '/';
}

function escapeHtml(s) {
  if (s == null || s === undefined) return '';
  const div = document.createElement('div');
  div.textContent = String(s);
  return div.innerHTML;
}

function formatPosted(days) {
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  return (days ?? 0) + ' days ago';
}

function getSourceBadgeClass(source) {
  const s = (source || '').toLowerCase();
  if (s === 'linkedin') return 'badge badge--linkedin';
  if (s === 'naukri') return 'badge badge--naukri';
  if (s === 'indeed') return 'badge badge--indeed';
  return 'badge badge--default';
}

function renderLanding() {
  return `
    <section class="landing">
      <h1 class="landing__headline">Stop Missing The Right Jobs.</h1>
      <p class="landing__subtext">Precision-matched job discovery delivered daily at 9AM.</p>
      <a href="#/settings" class="btn btn--primary btn--lg landing__cta">Start Tracking</a>
    </section>
  `;
}

function renderSettings() {
  const prefs = getPreferences();
  const p = prefs || DEFAULT_PREFS;
  const locOpts = LOCATIONS.map((l) => `<option value="${escapeHtml(l)}" ${(p.preferredLocations || []).includes(l) ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('');
  const modeCheck = (m) => (p.preferredMode || []).includes(m) ? 'checked' : '';
  const expOpts = ['', 'Fresher', '0-1', '1-3', '3-5'].map((e) => `<option value="${escapeHtml(e)}" ${p.experienceLevel === e ? 'selected' : ''}>${e || 'Select…'}</option>`).join('');

  return `
    <section class="page-section">
      <h1 class="page-placeholder__title">Settings</h1>
      <p class="page-placeholder__subtext">Configure your job preferences. Saved to this device.</p>
      <form class="settings-form" id="settings-form">
        <div class="settings-field">
          <label class="settings-label">Role keywords</label>
          <input type="text" name="roleKeywords" class="input" placeholder="e.g. React, Python, Backend" value="${escapeHtml(p.roleKeywords)}">
        </div>
        <div class="settings-field">
          <label class="settings-label">Preferred locations</label>
          <select name="preferredLocations" class="input" multiple size="4">
            ${locOpts}
          </select>
        </div>
        <div class="settings-field">
          <label class="settings-label">Mode</label>
          <div class="settings-checkboxes">
            ${MODES.map((m) => `<label class="settings-checkbox"><input type="checkbox" name="preferredMode" value="${escapeHtml(m)}" ${modeCheck(m)}> ${escapeHtml(m)}</label>`).join('')}
          </div>
        </div>
        <div class="settings-field">
          <label class="settings-label">Experience level</label>
          <select name="experienceLevel" class="input">${expOpts}</select>
        </div>
        <div class="settings-field">
          <label class="settings-label">Skills</label>
          <input type="text" name="skills" class="input" placeholder="e.g. Python, React, SQL" value="${escapeHtml(p.skills)}">
        </div>
        <div class="settings-field">
          <label class="settings-label">Minimum match score <span id="min-score-val">${p.minMatchScore}</span></label>
          <input type="range" name="minMatchScore" class="settings-slider" min="0" max="100" value="${p.minMatchScore}" id="min-match-slider">
        </div>
        <button type="submit" class="btn btn--primary">Save preferences</button>
      </form>
    </section>
  `;
}

function renderJobCard(job, prefs) {
  const score = computeMatchScore(job, prefs);
  const badgeClass = getMatchBadgeClass(score);
  const saved = getSavedIds().includes(job.id);
  const srcBadge = getSourceBadgeClass(job.source);

  return `
    <article class="job-card" data-id="${escapeHtml(job.id)}">
      <div class="job-card__header">
        <h2 class="job-card__title">${escapeHtml(job.title)}</h2>
        <div class="job-card__badges">
          <span class="${badgeClass}">${score}</span>
          <span class="job-card__source ${srcBadge}">${escapeHtml(job.source || '')}</span>
        </div>
      </div>
      <p class="job-card__company">${escapeHtml(job.company)}</p>
      <div class="job-card__meta">
        <span class="job-card__meta-item">${escapeHtml(job.location || '')}</span>
        <span class="job-card__meta-item">•</span>
        <span class="job-card__meta-item">${escapeHtml(job.mode || '')}</span>
        <span class="job-card__meta-item">•</span>
        <span class="job-card__meta-item">${escapeHtml(job.experience || '')}</span>
      </div>
      <p class="job-card__salary">${escapeHtml(job.salaryRange || '')}</p>
      <p class="job-card__posted">${formatPosted(job.postedDaysAgo)}</p>
      <div class="job-card__actions">
        <button type="button" class="btn btn--secondary btn--sm btn-view" data-id="${escapeHtml(job.id)}">View</button>
        <button type="button" class="btn btn--secondary btn--sm btn-save ${saved ? 'btn--saved' : ''}" data-id="${escapeHtml(job.id)}">${saved ? 'Saved' : 'Save'}</button>
        <a href="${escapeHtml(job.applyUrl || '#')}" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--sm">Apply</a>
      </div>
    </article>
  `;
}

function renderDashboard() {
  const jobs = typeof JOBS !== 'undefined' ? JOBS : [];
  const prefs = getPreferences();
  const opts = jobs.length ? getFilterOptions(jobs) : { locations: [], modes: [], experiences: [], sources: [] };
  const s = dashboardState;

  const filtered = jobs.length ? filterAndSortJobs(jobs, s, prefs, s.showOnlyMatches) : [];

  const hasPrefs = !!prefs;
  let listHtml;
  if (jobs.length === 0) {
    listHtml = '<div class="empty-state"><p class="empty-state__message">No jobs yet. In the next step, you will load a realistic dataset.</p></div>';
  } else if (filtered.length === 0) {
    listHtml = '<div class="empty-state"><p class="empty-state__message">No roles match your criteria. Adjust filters or lower threshold.</p></div>';
  } else {
    listHtml = filtered.map((j) => renderJobCard(j, prefs)).join('');
  }

  const locOpts = opts.locations.map((l) => `<option value="${escapeHtml(l)}" ${s.location === l ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('');
  const modeOpts = opts.modes.map((m) => `<option value="${escapeHtml(m)}" ${s.mode === m ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('');
  const expOpts = opts.experiences.map((e) => `<option value="${escapeHtml(e)}" ${s.experience === e ? 'selected' : ''}>${escapeHtml(e)}</option>`).join('');
  const srcOpts = opts.sources.map((src) => `<option value="${escapeHtml(src)}" ${s.source === src ? 'selected' : ''}>${escapeHtml(src)}</option>`).join('');

  return `
    <section class="page-section page-section--dashboard">
      <h1 class="page-placeholder__title">Dashboard</h1>
      ${!hasPrefs ? '<div class="prefs-banner">Set your preferences to activate intelligent matching.</div>' : ''}
      <div class="dashboard-controls">
        <div class="filter-bar">
          <input type="search" class="input filter-bar__search" placeholder="Search by title or company" id="filter-keyword" value="${escapeHtml(s.keyword)}">
          <select class="filter-bar__select" id="filter-location">
            <option value="">All locations</option>${locOpts}
          </select>
          <select class="filter-bar__select" id="filter-mode">
            <option value="">All modes</option>${modeOpts}
          </select>
          <select class="filter-bar__select" id="filter-experience">
            <option value="">All experience</option>${expOpts}
          </select>
          <select class="filter-bar__select" id="filter-source">
            <option value="">All sources</option>${srcOpts}
          </select>
          <select class="filter-bar__select" id="filter-sort">
            <option value="latest" ${s.sort === 'latest' ? 'selected' : ''}>Latest</option>
            <option value="match" ${s.sort === 'match' ? 'selected' : ''}>Match Score</option>
            <option value="salary" ${s.sort === 'salary' ? 'selected' : ''}>Salary</option>
          </select>
        </div>
        <label class="dashboard-toggle">
          <input type="checkbox" id="show-only-matches" ${s.showOnlyMatches ? 'checked' : ''}>
          <span>Show only jobs above my threshold</span>
        </label>
      </div>
      <div class="job-grid" id="job-list">${listHtml}</div>
    </section>
  `;
}

function renderSaved() {
  const ids = getSavedIds();
  const jobs = typeof JOBS !== 'undefined' ? JOBS.filter((j) => ids.includes(j.id)) : [];
  const prefs = getPreferences();

  const listHtml = jobs.length
    ? jobs.map((j) => renderJobCard(j, prefs)).join('')
    : '<div class="empty-state"><p class="empty-state__message">Jobs you save will appear here. No data yet.</p></div>';

  return `
    <section class="page-section">
      <h1 class="page-placeholder__title">Saved</h1>
      <p class="page-placeholder__subtext">${jobs.length} job${jobs.length !== 1 ? 's' : ''} saved.</p>
      <div class="job-grid" id="job-list">${listHtml}</div>
    </section>
  `;
}

function renderDigest() {
  const prefs = getPreferences();
  const jobs = typeof JOBS !== 'undefined' ? JOBS : [];
  const today = getTodayDateString();

  if (!prefs) {
    return `
      <section class="page-section">
        <h1 class="page-placeholder__title">Digest</h1>
        <div class="digest-blocked empty-state">
          <p class="empty-state__message">Set preferences to generate a personalized digest.</p>
          <a href="#/settings" class="btn btn--primary" style="margin-top: var(--space-md);">Go to Settings</a>
        </div>
      </section>
    `;
  }

  const digest = getDigestForToday();
  const hasDigest = digest && digest.jobs && digest.jobs.length > 0;
  const hasJobs = jobs.length > 0;

  let contentHtml;
  if (!hasJobs) {
    contentHtml = `
      <div class="digest-empty empty-state">
        <p class="empty-state__message">No matching roles today. Check again tomorrow.</p>
      </div>
    `;
  } else if (!hasDigest) {
    contentHtml = `
      <div class="digest-empty empty-state">
        <p class="empty-state__message">No digest yet. Click the button below to generate today's digest.</p>
        <button type="button" class="btn btn--primary digest-generate-btn" id="digest-generate-btn" style="margin-top: var(--space-md);">Generate Today's 9AM Digest (Simulated)</button>
      </div>
    `;
  } else {
    const jobsHtml = digest.jobs.map((j) => `
      <div class="digest-job">
        <h3 class="digest-job__title">${escapeHtml(j.title)}</h3>
        <p class="digest-job__meta">${escapeHtml(j.company)} • ${escapeHtml(j.location || '')} • ${escapeHtml(j.experience || '')} • Match: ${j.matchScore}</p>
        <a href="${escapeHtml(j.applyUrl || '#')}" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--sm">Apply</a>
      </div>
    `).join('');

    contentHtml = `
      <div class="digest-card">
        <header class="digest-header">
          <h2 class="digest-header__title">Top 10 Jobs For You — 9AM Digest</h2>
          <p class="digest-header__date">${digest.date}</p>
        </header>
        <div class="digest-jobs">${jobsHtml}</div>
        <footer class="digest-footer">
          <p class="digest-footer__text">This digest was generated based on your preferences.</p>
        </footer>
      </div>
      <div class="digest-actions">
        <button type="button" class="btn btn--secondary" id="digest-copy-btn">Copy Digest to Clipboard</button>
        <a href="#" class="btn btn--secondary" id="digest-mailto-btn">Create Email Draft</a>
      </div>
    `;
  }

  const generateBtnHtml = hasDigest
    ? `<button type="button" class="btn btn--secondary btn--sm digest-regenerate-btn" id="digest-regenerate-btn">Regenerate Digest</button>`
    : '';

  return `
    <section class="page-section digest-page">
      <h1 class="page-placeholder__title">Digest</h1>
      <p class="digest-demo-note">Demo Mode: Daily 9AM trigger simulated manually.</p>
      ${generateBtnHtml}
      ${contentHtml}
    </section>
  `;
}

function renderProof() {
  return `
    <section class="page-placeholder">
      <h1 class="page-placeholder__title">Proof</h1>
      <p class="page-placeholder__subtext">Placeholder for artifact collection. This section will be built in the next step.</p>
      <a href="#/jt/07-test" class="btn btn--primary" style="margin-top: var(--space-md);">Run Test Checklist</a>
    </section>
  `;
}

function renderTestChecklist() {
  const status = getTestStatus();
  const passed = getTestPassedCount();
  const total = TEST_ITEMS.length;
  const allPassed = passed === total;

  const itemsHtml = TEST_ITEMS.map((item) => {
    const checked = !!status[item.id];
    const tooltip = item.tooltip ? ` title="${escapeHtml(item.tooltip)}"` : '';
    return `
      <label class="test-checklist__item"${tooltip}>
        <input type="checkbox" class="test-checklist__checkbox" data-id="${escapeHtml(item.id)}" ${checked ? 'checked' : ''}>
        <span>${escapeHtml(item.label)}</span>
      </label>
    `;
  }).join('');

  return `
    <section class="page-section test-checklist-page">
      <h1 class="page-placeholder__title">Test Checklist</h1>
      <p class="test-checklist__summary" id="test-summary">Tests Passed: ${passed} / ${total}</p>
      ${!allPassed ? '<p class="test-checklist__warning">Resolve all issues before shipping.</p>' : ''}
      <div class="test-checklist__actions">
        <button type="button" class="btn btn--secondary btn--sm" id="test-reset-btn">Reset Test Status</button>
        ${allPassed ? '<a href="#/jt/08-ship" class="btn btn--primary btn--sm">Ready to Ship →</a>' : ''}
      </div>
      <div class="test-checklist" id="test-checklist">
        ${itemsHtml}
      </div>
    </section>
  `;
}

function renderShip() {
  const allPassed = areAllTestsPassed();

  if (!allPassed) {
    return `
      <section class="page-section ship-page">
        <h1 class="page-placeholder__title">Ship</h1>
        <div class="ship-locked empty-state">
          <p class="empty-state__message">Complete all tests before shipping.</p>
          <a href="#/jt/07-test" class="btn btn--primary" style="margin-top: var(--space-md);">Go to Test Checklist</a>
        </div>
      </section>
    `;
  }

  return `
    <section class="page-section ship-page">
      <h1 class="page-placeholder__title">Ship</h1>
      <p class="page-placeholder__subtext">All tests passed. Ready for deployment.</p>
    </section>
  `;
}

function render404() {
  return `
    <section class="page-placeholder">
      <h1 class="page-placeholder__title">Page Not Found</h1>
      <p class="page-placeholder__subtext">The page you are looking for does not exist.</p>
    </section>
  `;
}

function render(path) {
  const appBody = document.getElementById('app-body');
  if (!appBody) return;

  let content;
  switch (path) {
    case '/': content = renderLanding(); break;
    case '/settings': content = renderSettings(); break;
    case '/dashboard': content = renderDashboard(); break;
    case '/saved': content = renderSaved(); break;
    case '/digest': content = renderDigest(); break;
    case '/proof': content = renderProof(); break;
    case '/jt/07-test': content = renderTestChecklist(); break;
    case '/jt/08-ship': content = renderShip(); break;
    default: content = render404();
  }
  appBody.innerHTML = content;
  postRender(path);
}

function postRender(path) {
  if (path === '/settings') initSettings();
  else if (path === '/dashboard') initDashboard();
  else if (path === '/saved') initSaved();
  else if (path === '/digest') initDigest();
  else if (path === '/jt/07-test') initTestChecklist();
}

function initSettings() {
  const form = document.getElementById('settings-form');
  const slider = document.getElementById('min-match-slider');
  const valEl = document.getElementById('min-score-val');

  if (slider && valEl) {
    slider.addEventListener('input', () => { valEl.textContent = slider.value; });
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const preferredLocations = form.querySelectorAll('[name="preferredLocations"] option:checked');
      const locs = Array.from(preferredLocations).map((o) => o.value);
      const preferredMode = Array.from(form.querySelectorAll('[name="preferredMode"]:checked')).map((c) => c.value);

      savePreferences({
        roleKeywords: fd.get('roleKeywords') || '',
        preferredLocations: locs,
        preferredMode,
        experienceLevel: fd.get('experienceLevel') || '',
        skills: fd.get('skills') || '',
        minMatchScore: parseInt(fd.get('minMatchScore'), 10) || 40
      });
      render('/settings');
    });
  }
}

function readDashboardState() {
  const kw = document.getElementById('filter-keyword');
  const loc = document.getElementById('filter-location');
  const mode = document.getElementById('filter-mode');
  const exp = document.getElementById('filter-experience');
  const src = document.getElementById('filter-source');
  const sort = document.getElementById('filter-sort');
  const toggle = document.getElementById('show-only-matches');

  dashboardState = {
    keyword: kw ? kw.value : '',
    location: loc ? loc.value : '',
    mode: mode ? mode.value : '',
    experience: exp ? exp.value : '',
    source: src ? src.value : '',
    sort: sort ? sort.value : 'latest',
    showOnlyMatches: toggle ? toggle.checked : false
  };
}

function initDashboard() {
  const redraw = () => {
    readDashboardState();
    const grid = document.getElementById('job-list');
    if (!grid) return;
    const jobs = typeof JOBS !== 'undefined' ? JOBS : [];
    const prefs = getPreferences();
    const s = dashboardState;
    const filtered = jobs.length ? filterAndSortJobs(jobs, s, prefs, s.showOnlyMatches) : [];
    let listHtml;
    if (jobs.length === 0) {
      listHtml = '<div class="empty-state"><p class="empty-state__message">No jobs yet. In the next step, you will load a realistic dataset.</p></div>';
    } else if (filtered.length === 0) {
      listHtml = '<div class="empty-state"><p class="empty-state__message">No roles match your criteria. Adjust filters or lower threshold.</p></div>';
    } else {
      listHtml = filtered.map((j) => renderJobCard(j, prefs)).join('');
    }
    grid.innerHTML = listHtml;
    attachJobCardListeners();
  };

  const keywordEl = document.getElementById('filter-keyword');
  if (keywordEl) {
    keywordEl.addEventListener('input', () => {
      clearTimeout(keywordDebounce);
      keywordDebounce = setTimeout(redraw, 200);
    });
  }

  ['filter-location', 'filter-mode', 'filter-experience', 'filter-source', 'filter-sort'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', redraw);
  });

  const toggle = document.getElementById('show-only-matches');
  if (toggle) toggle.addEventListener('change', redraw);

  attachJobCardListeners();
}

function attachJobCardListeners() {
  document.querySelectorAll('.btn-view').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      const job = typeof JOBS !== 'undefined' ? JOBS.find((j) => j.id === id) : null;
      if (job) openJobModal(job);
    };
  });

  document.querySelectorAll('.btn-save').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      const saved = toggleSaved(id);
      btn.textContent = saved ? 'Saved' : 'Save';
      btn.classList.toggle('btn--saved', saved);
      if (getCurrentPath() === '/saved') render('/saved');
    };
  });
}

function openJobModal(job) {
  let overlay = document.getElementById('job-modal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'job-modal';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = `
      <div class="modal" role="dialog">
        <div class="modal__header">
          <h2 class="modal__title" id="modal-title"></h2>
          <button type="button" class="modal__close" aria-label="Close">&times;</button>
        </div>
        <div class="modal__body">
          <p class="modal__company body-base" id="modal-company" style="font-weight: 600; margin-bottom: var(--space-sm);"></p>
          <p class="modal__description" id="modal-description"></p>
          <div class="modal__skills" id="modal-skills"></div>
        </div>
        <div class="modal__footer">
          <button type="button" class="btn btn--secondary btn-save" id="modal-save">Save</button>
          <a href="#" class="btn btn--primary" id="modal-apply">Apply</a>
        </div>
      </div>
    `;
    overlay.onclick = (e) => {
      if (e.target === overlay || e.target.classList.contains('modal__close')) closeJobModal();
    };
    document.body.appendChild(overlay);
  }

  document.getElementById('modal-title').textContent = job.title;
  document.getElementById('modal-company').textContent = job.company;
  document.getElementById('modal-description').textContent = job.description || 'No description available.';
  const skillsEl = document.getElementById('modal-skills');
  skillsEl.innerHTML = (job.skills || []).map((s) => `<span class="modal__skill">${escapeHtml(s)}</span>`).join('');

  const applyBtn = document.getElementById('modal-apply');
  applyBtn.href = job.applyUrl || '#';
  applyBtn.target = '_blank';
  applyBtn.rel = 'noopener noreferrer';

  const saveBtn = document.getElementById('modal-save');
  const saved = getSavedIds().includes(job.id);
  saveBtn.textContent = saved ? 'Saved' : 'Save';
  saveBtn.classList.toggle('btn--saved', saved);
  saveBtn.onclick = () => {
    const nowSaved = toggleSaved(job.id);
    saveBtn.textContent = nowSaved ? 'Saved' : 'Save';
    saveBtn.classList.toggle('btn--saved', nowSaved);
    if (getCurrentPath() === '/saved') render('/saved');
    attachJobCardListeners();
  };

  overlay.classList.add('is-open');
  overlay.setAttribute('aria-hidden', 'false');
}

function closeJobModal() {
  const overlay = document.getElementById('job-modal');
  if (overlay) {
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }
}

function initSaved() {
  attachJobCardListeners();
}

function initTestChecklist() {
  const checklist = document.getElementById('test-checklist');
  if (checklist) {
    checklist.addEventListener('change', (e) => {
      const cb = e.target.closest('.test-checklist__checkbox');
      if (cb && cb.dataset.id) {
        setTestItem(cb.dataset.id, cb.checked);
        render('/jt/07-test');
      }
    });
  }

  const resetBtn = document.getElementById('test-reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      clearTestStatus();
      render('/jt/07-test');
    });
  }
}

function initDigest() {
  const generateBtn = document.getElementById('digest-generate-btn');
  if (generateBtn) {
    generateBtn.addEventListener('click', () => {
      const jobs = typeof JOBS !== 'undefined' ? JOBS : [];
      const prefs = getPreferences();
      const digest = generateOrLoadDigest(jobs, prefs);
      render('/digest');
    });
  }

  const regenBtn = document.getElementById('digest-regenerate-btn');
  if (regenBtn) {
    regenBtn.addEventListener('click', () => {
      const jobs = typeof JOBS !== 'undefined' ? JOBS : [];
      const prefs = getPreferences();
      const digest = generateDigest(jobs, prefs);
      render('/digest');
    });
  }

  const copyBtn = document.getElementById('digest-copy-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const digest = getDigestForToday();
      const text = formatDigestPlainText(digest);
      if (text) {
        navigator.clipboard.writeText(text).then(() => {
          copyBtn.textContent = 'Copied';
          setTimeout(() => { copyBtn.textContent = 'Copy Digest to Clipboard'; }, 1500);
        });
      }
    });
  }

  const mailtoBtn = document.getElementById('digest-mailto-btn');
  if (mailtoBtn) {
    const digest = getDigestForToday();
    const body = formatDigestMailtoBody(digest);
    mailtoBtn.href = `mailto:?subject=${encodeURIComponent('My 9AM Job Digest')}&body=${body}`;
    mailtoBtn.target = '_blank';
  }
}

function updateNav(path) {
  document.querySelectorAll('.nav-link').forEach((a) => {
    const href = a.getAttribute('href');
    const linkPath = href ? href.replace(/^#/, '') || '/' : '/';
    a.classList.toggle('active', linkPath === path);
  });
}

function closeMobileNav() {
  document.getElementById('nav-toggle')?.setAttribute('aria-expanded', 'false');
  document.getElementById('nav-panel')?.classList.remove('is-open');
}

function openMobileNav() {
  document.getElementById('nav-toggle')?.setAttribute('aria-expanded', 'true');
  document.getElementById('nav-panel')?.classList.add('is-open');
}

function handleNavClick(e) {
  const a = e.target.closest('.nav-link');
  if (!a) return;
  const href = a.getAttribute('href');
  if (!href || href === '#' || !href.startsWith('#')) return;
  const path = href.slice(1) || '/';
  if (path === getCurrentPath()) {
    e.preventDefault();
    closeMobileNav();
    return;
  }
  closeMobileNav();
}

function handleHashChange() {
  const path = getCurrentPath();
  render(path);
  updateNav(path);
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeJobModal();
});

function init() {
  document.querySelectorAll('.nav-link').forEach((a) => {
    a.addEventListener('click', handleNavClick);
  });

  const toggle = document.getElementById('nav-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      if (expanded) closeMobileNav();
      else openMobileNav();
    });
  }

  document.getElementById('nav-panel')?.addEventListener('click', (e) => {
    if (e.target.closest('.nav-link')) closeMobileNav();
  });

  window.addEventListener('hashchange', handleHashChange);
  handleHashChange();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
