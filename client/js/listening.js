import { api } from './api.js';
import { mountLayout } from './layout.js';
import { mountQuiz } from './quiz.js';
import { escapeHtml, formatMinutes, icon, levelBadge, refreshIcons, speak, toast } from './ui.js';

const state = { items: [], level: '', category: '', current: null };

function row(item) {
  return `<button class="material-row" data-open="${encodeURIComponent(item.slug)}">
    <span class="material-icon">${icon('headphones', 20)}</span>
    <span class="material-info"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description)} · ${item.questionCount} вопросов${item.bestScore !== null ? ` · лучший результат ${item.bestScore}/${item.attempts[0]?.maxScore || '—'}` : ''}</span></span>
    <span class="material-meta">${levelBadge(item.level)}<span class="badge">${escapeHtml(item.category)}</span>${icon('chevron-right', 17)}</span>
  </button>`;
}

function listHtml(content) {
  const categories = [...new Set(state.items.map((item) => item.category))].sort();
  const filtered = state.items.filter((item) => (!state.level || item.level === state.level) && (!state.category || item.category === state.category));
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Аудирование</h1><p>50 материалов A1–B1 с транскриптами, словарём и вопросами на понимание. Слушайте несколько раз: сначала без транскрипта, затем с ним.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/videos.html">${icon('play', 17)} Видео</a></div>
    </div>
    <div class="grammar-toolbar">
      ${['', 'A1', 'A2', 'B1'].map((level) => `<button class="chip ${state.level === level ? 'active' : ''}" data-level="${level}">${level || 'Все'}</button>`).join('')}
      ${categories.map((category) => `<button class="chip ${state.category === category ? 'active' : ''}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('')}
    </div>
    <div class="material-list">${filtered.map(row).join('')}</div>
    ${!filtered.length ? '<div class="empty"><h3>Материалы не найдены</h3><p>Измените фильтры.</p></div>' : ''}
  `;
  refreshIcons();
  content.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => { state.level = button.dataset.level; listHtml(content); }));
  content.querySelectorAll('[data-category]').forEach((button) => button.addEventListener('click', () => { state.category = button.dataset.category; listHtml(content); }));
  content.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', () => openItem(content, button.dataset.open)));
}

async function openItem(content, id) {
  content.innerHTML = '<div class="skeleton" style="height:400px"></div>';
  let material;
  try {
    const data = await api.get(`/api/listening/${encodeURIComponent(id)}`);
    material = data.material;
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  content.innerHTML = `
    <button class="btn btn-sm btn-ghost mb-16" id="back-list">${icon('arrow-left', 16)} Все материалы</button>
    <div class="material-detail-head">
      <div class="row">${levelBadge(material.level)}<span class="badge">${escapeHtml(material.category)}</span><span class="badge">${formatMinutes(Math.round((material.durationSec || 60) / 60))}</span></div>
      <h1>${escapeHtml(material.title)}</h1>
      <p>${escapeHtml(material.description)}</p>
    </div>
    <div class="audio-panel">
      <div class="row-between"><div><strong>Аудио</strong><div class="text-xs text-muted">${escapeHtml(material.source)}</div></div><button class="btn btn-sm btn-outline" id="tts-fallback">${icon('volume-2', 15)} Озвучить текст</button></div>
      <audio class="audio-player" id="listening-audio" controls preload="metadata" src="${escapeHtml(material.audioUrl)}"></audio>
      <div class="text-xs text-muted mt-8" id="audio-note"></div>
    </div>
    <div class="grid-2" style="align-items:start">
      <div class="stack">
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('circle-help', 18)} Вопросы</div><div class="card-subtitle">Ответьте после прослушивания</div></div>
          <div id="listening-quiz"></div>
        </div>
      </div>
      <div class="stack">
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('languages', 18)} Словарь</div></div>
          <div class="vocab-chips">${(material.vocabulary || []).map((word) => `<span class="vocab-chip"><strong>${escapeHtml(word.word)}</strong> — ${escapeHtml(word.translation)}</span>`).join('')}</div>
        </div>
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('file-text', 18)} Транскрипт</div><button class="btn btn-sm btn-ghost" id="toggle-transcript">${icon('eye', 15)} Показать</button></div>
          <div class="transcript-box hidden" id="transcript">${escapeHtml(material.transcript)}</div>
        </div>
      </div>
    </div>
  `;
  refreshIcons();
  material.questions.forEach((question) => { question.points = question.points || 1; });
  mountQuiz(document.getElementById('listening-quiz'), {
    questions: material.questions,
    submitLabel: 'Проверить понимание',
    submit: (answers, meta) => api.post(`/api/listening/${encodeURIComponent(material.id)}/submit`, { answers, durationSec: meta.durationSec }),
    onResult: async (result) => {
      document.getElementById('transcript')?.classList.remove('hidden');
      const note = document.getElementById('audio-note');
      if (note) note.textContent = 'Транскрипт открыт после ответов. Сравните услышанное с текстом и отметьте незнакомые связки.';
      await refreshStats();
    },
  });

  document.getElementById('back-list')?.addEventListener('click', () => {
    history.replaceState(null, '', '/pages/listening.html');
    listHtml(content);
    load();
  });
  document.getElementById('toggle-transcript')?.addEventListener('click', (event) => {
    const box = document.getElementById('transcript');
    const hidden = box.classList.toggle('hidden');
    event.currentTarget.innerHTML = `${icon(hidden ? 'eye' : 'eye-off', 15)} ${hidden ? 'Показать' : 'Скрыть'}`;
  });
  document.getElementById('tts-fallback')?.addEventListener('click', () => speak(material.transcript, { rate: 0.9 }));
  const audio = document.getElementById('listening-audio');
  audio?.addEventListener('error', () => {
    const note = document.getElementById('audio-note');
    if (note) note.textContent = 'Аудиофайл недоступен — используйте кнопку «Озвучить текст».';
  });
}

async function load() {
  const data = await api.get('/api/listening');
  state.items = data.items;
}

async function refreshStats() {}

async function init() {
  const { content } = await mountLayout({ active: 'listening', title: 'Аудирование', subtitle: '50 материалов с транскриптами' });
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  try {
    await load();
    const id = new URLSearchParams(location.search).get('id');
    if (id) await openItem(content, id);
    else listHtml(content);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка загрузки', 'error'));
