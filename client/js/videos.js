import { api } from './api.js';
import { mountLayout } from './layout.js';
import { debounce, escapeHtml, formatMinutes, icon, levelBadge, openModal, refreshIcons, toast } from './ui.js';

const state = { videos: [], categories: [], level: '', category: '', search: '', current: null };
const POS_LABELS = {};

function duration(seconds) {
  if (!seconds) return '—';
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function card(video) {
  return `<article class="card card-hover video-card">
    <button class="video-thumb" data-video="${encodeURIComponent(video.slug)}" style="border:0;text-align:left">
      <img src="${escapeHtml(video.thumbnailUrl)}" alt="" loading="lazy">
      <span class="video-play-badge">${icon('play', 17)}</span>
      <span class="video-duration">${duration(video.durationSec)}</span>
    </button>
    <div class="video-body">
      <h3>${escapeHtml(video.title)}</h3>
      <div class="channel">${escapeHtml(video.channel)}</div>
      <div class="row-between">
        <div class="row" style="gap:6px">${levelBadge(video.level)}<span class="badge">${escapeHtml(video.category)}</span></div>
        ${video.progress?.completed ? `<span class="video-progress">${icon('check-circle-2', 13)} просмотрено</span>` : ''}
      </div>
    </div>
  </article>`;
}

function render(content) {
  const filtered = state.videos.filter((video) => {
    if (state.level && video.level !== state.level) return false;
    if (state.category && video.category !== state.category) return false;
    if (state.search) {
      const query = state.search.toLowerCase();
      return video.title.toLowerCase().includes(query) || video.channel.toLowerCase().includes(query);
    }
    return true;
  });
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Видеоуроки</h1><p>Реальные видео с официальных каналов. Смотрите внутри платформы, выполняйте задания до и после просмотра.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/grammar.html">${icon('book-open-text', 17)} К грамматике</a></div>
    </div>
    <div class="grammar-toolbar">
      ${['', 'A1', 'A2', 'B1'].map((level) => `<button class="chip ${state.level === level ? 'active' : ''}" data-level="${level}">${level || 'Все уровни'}</button>`).join('')}
      <select class="select" id="video-category" style="max-width:220px;min-height:38px;padding-block:6px">
        <option value="">Все категории</option>
        ${state.categories.map((category) => `<option value="${escapeHtml(category.category)}" ${state.category === category.category ? 'selected' : ''}>${escapeHtml(category.category)} (${category.count})</option>`).join('')}
      </select>
      <div class="input-group" style="margin-left:auto;max-width:300px;width:100%">
        ${icon('search', 18)}
        <input class="input" id="video-search" placeholder="Поиск по видео..." value="${escapeHtml(state.search)}">
      </div>
    </div>
    ${filtered.length ? `<div class="video-grid">${filtered.map(card).join('')}</div>` : `<div class="empty"><div class="empty-icon">${icon('video-off', 26)}</div><h3>Видео не найдены</h3><p>Измените фильтры или запрос.</p></div>`}
    <div class="alert alert-info mt-24">${icon('shield-check', 18)}<div><strong>Только официальные источники.</strong> Плеер использует YouTube Embed, видео не скачиваются и не копируются. Если видео недоступно для встраивания, откроется оригинальный источник.</div></div>
  `;
  refreshIcons();
  content.querySelectorAll('[data-level]').forEach((button) => {
    button.addEventListener('click', () => {
      state.level = button.dataset.level;
      render(content);
    });
  });
  const category = content.querySelector('#video-category');
  category?.addEventListener('change', () => {
    state.category = category.value;
    render(content);
  });
  const search = content.querySelector('#video-search');
  search?.addEventListener('input', debounce(() => {
    state.search = search.value.trim();
    render(content);
    content.querySelector('#video-search')?.focus();
  }, 250));
  content.querySelectorAll('[data-video]').forEach((button) => {
    button.addEventListener('click', () => openVideo(button.dataset.video));
  });
}

async function openVideo(idOrSlug) {
  try {
    const { video } = await api.get(`/api/videos/${encodeURIComponent(idOrSlug)}`);
    state.current = video;
    const modal = openModal(`
      <div class="modal-header">
        <div><span class="eyebrow">${escapeHtml(video.channel)}</span><h3>${escapeHtml(video.title)}</h3></div>
        <button class="btn btn-icon btn-ghost" data-close aria-label="Закрыть">${icon('x', 18)}</button>
      </div>
      <div class="video-frame">
        <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?rel=0" title="${escapeHtml(video.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
      </div>
      <div class="video-detail-meta">
        ${levelBadge(video.level)}<span class="badge">${escapeHtml(video.category)}</span>
        <span class="text-xs text-muted">${duration(video.durationSec)} · ${escapeHtml(video.channel)}</span>
        ${video.progress?.completed ? '<span class="badge badge-primary">Просмотрено</span>' : ''}
      </div>
      <p class="video-detail-desc">${escapeHtml(video.description)}</p>
      <div class="video-notes">
        <div class="video-note-box"><h4>${icon('target', 15)} Цель просмотра</h4><ul>${(video.objectives || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>
        <div class="video-note-box"><h4>${icon('circle-help', 15)} Перед просмотром</h4><ul>${(video.preQuestions || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>
        <div class="video-note-box"><h4>${icon('languages', 15)} Ключевые слова</h4><p>${(video.keyWords || []).map(escapeHtml).join(' · ')}</p></div>
        <div class="video-note-box"><h4>${icon('pencil-line', 15)} После просмотра</h4><ul>${(video.postQuestions || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>
      </div>
      <div class="video-actions">
        <button class="btn btn-primary" id="video-complete">${icon('check', 17)} ${video.progress?.completed ? 'Просмотрено' : 'Отметить просмотр'}</button>
        ${video.grammarTopic ? `<a class="btn btn-outline" href="/pages/lesson.html?slug=${encodeURIComponent(video.grammarTopic.slug)}">${icon('book-open-text', 17)} Урок: ${escapeHtml(video.grammarTopic.titleRu)}</a>` : ''}
        <a class="btn btn-ghost" href="${escapeHtml(video.sourceUrl)}" target="_blank" rel="noopener noreferrer">${icon('external-link', 16)} Оригинал</a>
      </div>
    `, { wide: true });
    modal.element.classList.add('video-player-modal');
    const complete = modal.element.querySelector('#video-complete');
    complete.addEventListener('click', async () => {
      complete.disabled = true;
      try {
        await api.post(`/api/videos/${video.id}/progress`, { completed: true, watchedSeconds: video.durationSec || 600 });
        complete.innerHTML = `${icon('check', 17)} Просмотрено`;
        toast('Просмотр сохранён, +10 XP', 'success');
        await loadVideos();
      } catch (error) {
        toast(error.message, 'error');
        complete.disabled = false;
      }
    });
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadVideos() {
  const data = await api.get('/api/videos');
  state.videos = data.videos;
}

async function init() {
  const { content } = await mountLayout({ active: 'videos', title: 'Видеоуроки', subtitle: 'Библиотека официальных видео' });
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  try {
    const [videos, categories] = await Promise.all([api.get('/api/videos'), api.get('/api/videos/categories')]);
    state.videos = videos.videos;
    state.categories = categories.categories;
    render(content);
    const direct = new URLSearchParams(location.search).get('video');
    if (direct) openVideo(direct);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка загрузки видео', 'error'));
