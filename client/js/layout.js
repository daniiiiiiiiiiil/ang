import { api } from './api.js';
import { escapeHtml, icon, initials, refreshIcons, toast } from './ui.js';

const NAV = [
  {
    label: 'Обучение',
    items: [
      { id: 'dashboard', href: '/pages/dashboard.html', icon: 'layout-dashboard', label: 'Обзор' },
      { id: 'course', href: '/pages/course.html', icon: 'route', label: 'Программа' },
      { id: 'grammar', href: '/pages/grammar.html', icon: 'book-open-text', label: 'Грамматика' },
      { id: 'vocabulary', href: '/pages/vocabulary.html', icon: 'languages', label: 'Словарь' },
      { id: 'videos', href: '/pages/videos.html', icon: 'play-square', label: 'Видео' },
    ],
  },
  {
    label: 'Практика',
    items: [
      { id: 'listening', href: '/pages/listening.html', icon: 'headphones', label: 'Аудирование' },
      { id: 'speaking', href: '/pages/speaking.html', icon: 'mic', label: 'Говорение' },
      { id: 'reading', href: '/pages/reading.html', icon: 'book-open', label: 'Чтение' },
      { id: 'writing', href: '/pages/writing.html', icon: 'pen-line', label: 'Письмо' },
      { id: 'tests', href: '/pages/tests.html', icon: 'clipboard-check', label: 'Тесты' },
    ],
  },
  {
    label: 'Прогресс',
    items: [
      { id: 'statistics', href: '/pages/statistics.html', icon: 'chart-no-axes-combined', label: 'Статистика' },
      { id: 'achievements', href: '/pages/achievements.html', icon: 'award', label: 'Достижения' },
      { id: 'weak-spots', href: '/pages/weak-spots.html', icon: 'target', label: 'Слабые места' },
    ],
  },
];

let cachedUser = null;

export async function getMe(force = false) {
  if (cachedUser && !force) return cachedUser;
  const data = await api.get('/api/auth/me');
  cachedUser = data.user;
  return cachedUser;
}

export function setCachedUser(user) {
  cachedUser = user;
}

function applyTheme(theme) {
  const next = theme || localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
  return next;
}

export function setupTheme() {
  applyTheme();
}

function themeIcon() {
  return document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon';
}

export async function mountLayout({ active, title, subtitle = '', actions = '' } = {}) {
  let user;
  try {
    user = await getMe(true);
  } catch (error) {
    if (error.status === 401) {
      location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
      return new Promise(() => {});
    }
    document.body.innerHTML = `<div class="container" style="padding:60px 0"><div class="alert alert-danger">${escapeHtml(error.message)}</div></div>`;
    throw error;
  }

  if (!user.profile?.onboardingCompleted && !location.pathname.includes('onboarding')) {
    location.href = '/onboarding.html';
    return new Promise(() => {});
  }

  applyTheme();
  const navHtml = NAV.map((group) => `
    <div class="nav-section">
      <div class="nav-label">${group.label}</div>
      ${group.items.map((item) => `
        <a class="nav-item ${active === item.id ? 'active' : ''}" href="${item.href}">
          ${icon(item.icon, 18)}<span>${item.label}</span>
          ${item.id === 'vocabulary' ? '<span class="nav-badge hidden" id="due-badge">0</span>' : ''}
        </a>
      `).join('')}
    </div>
  `).join('');

  document.body.innerHTML = `
    <a class="skip-link" href="#page-content">К содержанию</a>
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <a class="brand" href="/pages/dashboard.html">
          <span class="brand-mark">E</span>
          <span class="brand-text"><strong>English Path</strong><span>A1 → B1</span></span>
        </a>
        <nav class="side-nav" aria-label="Основная навигация">
          ${navHtml}
          ${user.role === 'ADMIN' ? `<div class="nav-section"><div class="nav-label">Управление</div><a class="nav-item ${active === 'admin' ? 'active' : ''}" href="/pages/admin.html">${icon('shield-check', 18)}<span>Админ-панель</span></a></div>` : ''}
        </nav>
        <div class="sidebar-foot">
          <a class="side-profile" href="/pages/profile.html">
            <span class="avatar avatar-sm">${escapeHtml(initials(user.name))}</span>
            <span class="side-profile-info"><strong>${escapeHtml(user.name)}</strong><span>${escapeHtml(user.profile?.currentLevel || 'A1')} · неделя ${user.profile?.currentWeek || 1}</span></span>
          </a>
          <div class="theme-toggle-row">
            ${icon('moon-star', 16)}<span>Тёмная тема</span>
            <button class="switch" id="theme-switch" role="switch" aria-checked="${document.documentElement.dataset.theme === 'dark'}" aria-label="Переключить тему"></button>
          </div>
        </div>
      </aside>
      <div class="mobile-overlay" id="mobile-overlay"></div>
      <div class="main-shell">
        <header class="topbar">
          <button class="menu-toggle" id="menu-toggle" aria-label="Открыть меню">${icon('menu', 20)}</button>
          <div class="topbar-title">
            <h1>${escapeHtml(title)}</h1>
            ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
          </div>
          <div class="topbar-actions">
            ${actions}
            <span class="topbar-pill" title="Серия дней">${icon('flame', 15)}<span id="topbar-streak">${user.streak || 0}</span></span>
            <span class="topbar-pill xp" title="Опыт">${icon('zap', 15)}<span id="topbar-xp">${user.xp || 0}</span></span>
          </div>
        </header>
        <main class="page-content" id="page-content"></main>
      </div>
    </div>
    <div id="toast-root"></div>
  `;
  refreshIcons();

  const switchButton = document.getElementById('theme-switch');
  switchButton?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    switchButton.setAttribute('aria-checked', String(next === 'dark'));
    refreshIcons();
  });

  const menuToggle = document.getElementById('menu-toggle');
  const overlay = document.getElementById('mobile-overlay');
  const closeMenu = () => document.body.classList.remove('sidebar-open');
  menuToggle?.addEventListener('click', () => document.body.classList.toggle('sidebar-open'));
  overlay?.addEventListener('click', closeMenu);
  document.querySelectorAll('.nav-item').forEach((item) => item.addEventListener('click', closeMenu));

  // Track active study time in small, capped increments. The server enforces the cap.
  let lastTick = Date.now();
  setInterval(() => {
    if (document.hidden) return;
    const minutes = Math.max(1, Math.round((Date.now() - lastTick) / 60000));
    lastTick = Date.now();
    if (minutes >= 1) {
      fetch('/api/progress/time', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ minutes: Math.min(10, minutes), source: active || 'study' }),
        keepalive: true,
      }).catch(() => {});
    }
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) lastTick = Date.now();
  });

  api.get('/api/vocabulary/stats').then((stats) => {
    const badge = document.getElementById('due-badge');
    if (badge && stats.due > 0) {
      badge.textContent = stats.due > 99 ? '99+' : String(stats.due);
      badge.classList.remove('hidden');
    }
  }).catch(() => {});

  return {
    content: document.getElementById('page-content'),
    user,
    setUser(next) {
      cachedUser = next;
    },
    toast,
  };
}

export function pageHead(title, subtitle, actions = '') {
  return `<div class="page-head">
    <div><h1>${escapeHtml(title)}</h1>${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}</div>
    ${actions ? `<div class="page-actions">${actions}</div>` : ''}
  </div>`;
}
