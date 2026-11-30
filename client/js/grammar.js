import { api } from './api.js';
import { mountLayout } from './layout.js';
import { debounce, escapeHtml, icon, levelBadge, refreshIcons, toast } from './ui.js';

const state = { level: '', search: '', topics: [] };

function render(content) {
  const filtered = state.topics.filter((topic) => {
    if (state.level && topic.level !== state.level) return false;
    if (state.search) {
      const query = state.search.toLowerCase();
      return topic.title.toLowerCase().includes(query) || topic.titleRu.toLowerCase().includes(query) || topic.slug.includes(query);
    }
    return true;
  });

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Грамматика A1–B1</h1><p>63 темы с объяснениями на русском, таблицами, примерами и типичными ошибками. Каждая тема связана с уроком и упражнениями.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/videos.html">${icon('play', 17)} Видео</a></div>
    </div>
    <div class="grammar-toolbar">
      <button class="chip ${!state.level ? 'active' : ''}" data-level="">Все уровни</button>
      ${['A1', 'A2', 'B1'].map((level) => `<button class="chip ${state.level === level ? 'active' : ''}" data-level="${level}">${level}</button>`).join('')}
      <div class="input-group" style="margin-left:auto;max-width:300px;width:100%">
        ${icon('search', 18)}
        <input class="input" id="grammar-search" placeholder="Найти тему..." value="${escapeHtml(state.search)}">
      </div>
    </div>
    ${filtered.length ? `<div class="grammar-grid">${filtered.map((topic) => `
      <a class="card card-hover topic-card" href="/pages/lesson.html?slug=${encodeURIComponent(topic.slug)}">
        <div class="topic-card-top"><span class="topic-icon">${icon('book-open-text', 18)}</span>${levelBadge(topic.level)}</div>
        <h3>${escapeHtml(topic.titleRu)}</h3>
        <div class="topic-en">${escapeHtml(topic.title)}</div>
        <p>${escapeHtml(topic.summary)}</p>
        <div class="topic-meta">
          <span>${icon('pencil-line', 12)} ${topic._count.exercises} упр.</span>
          <span>${icon('play', 12)} ${topic._count.videos} видео</span>
          <span>${icon('quote', 12)} ${topic._count.examples} примеров</span>
        </div>
      </a>
    `).join('')}</div>` : `<div class="empty"><div class="empty-icon">${icon('search-x', 26)}</div><h3>Темы не найдены</h3><p>Измените запрос или выберите другой уровень.</p></div>`}
  `;
  refreshIcons();

  content.querySelectorAll('[data-level]').forEach((button) => {
    button.addEventListener('click', () => {
      state.level = button.dataset.level;
      render(content);
    });
  });
  const search = content.querySelector('#grammar-search');
  search?.addEventListener('input', debounce(() => {
    state.search = search.value.trim();
    render(content);
    const nextSearch = content.querySelector('#grammar-search');
    nextSearch?.focus();
  }, 250));
}

async function init() {
  const { content } = await mountLayout({ active: 'grammar', title: 'Грамматика', subtitle: 'Теория и практика по уровням' });
  content.innerHTML = '<div class="skeleton" style="height:400px"></div>';
  try {
    const data = await api.get('/api/grammar');
    state.topics = data.topics;
    render(content);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка загрузки', 'error'));
