import { api } from './api.js';
import { mountLayout } from './layout.js';
import { debounce, escapeHtml, formatDate, icon, levelBadge, refreshIcons, speak, toast } from './ui.js';

const state = {
  items: [],
  level: '',
  category: '',
  search: '',
  current: null,
  stream: null,
  recorder: null,
  chunks: [],
  startedAt: 0,
  timer: null,
};

function card(item) {
  return `<button class="card card-hover speaking-card" data-open="${encodeURIComponent(item.slug)}" style="text-align:left">
    <div class="row-between"><div class="row">${levelBadge(item.level)}<span class="badge">${escapeHtml(item.category)}</span></div>${item.myRecording ? `<span class="badge badge-primary">${icon('mic', 11)} записано</span>` : ''}</div>
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.description)}</p>
    <div class="row-between"><span class="text-xs text-muted">${item.questions.length} вопросов · ${item.minSeconds} сек</span><span class="link-arrow">Открыть ${icon('arrow-right', 14)}</span></div>
  </button>`;
}

function listHtml(content) {
  const categories = [...new Set(state.items.map((item) => item.category))].sort();
  const filtered = state.items.filter((item) => {
    if (state.level && item.level !== state.level) return false;
    if (state.category && item.category !== state.category) return false;
    if (state.search) return item.title.toLowerCase().includes(state.search.toLowerCase());
    return true;
  });
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Говорение</h1><p>100 разговорных тем с вопросами, образцами ответов и диалогами. Записывайте себя, слушайте и сравнивайте с примером.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/vocabulary.html?tab=review">${icon('languages', 17)} Слова</a></div>
    </div>
    <div class="grammar-toolbar">
      ${['', 'A1', 'A2', 'B1'].map((level) => `<button class="chip ${state.level === level ? 'active' : ''}" data-level="${level}">${level || 'Все'}</button>`).join('')}
      <div class="input-group" style="margin-left:auto;max-width:280px;width:100%">${icon('search', 18)}<input class="input" id="speaking-search" placeholder="Найти тему..." value="${escapeHtml(state.search)}"></div>
    </div>
    <div class="material-list" style="margin-bottom:16px">${categories.map((category) => `<button class="chip ${state.category === category ? 'active' : ''}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('')}</div>
    <div class="speaking-list">${filtered.map(card).join('')}</div>
    ${!filtered.length ? '<div class="empty"><h3>Темы не найдены</h3><p>Измените фильтры.</p></div>' : ''}
  `;
  refreshIcons();
  content.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => { state.level = button.dataset.level; listHtml(content); }));
  content.querySelectorAll('[data-category]').forEach((button) => button.addEventListener('click', () => { state.category = button.dataset.category; listHtml(content); }));
  const search = content.querySelector('#speaking-search');
  search?.addEventListener('input', debounce(() => { state.search = search.value.trim(); listHtml(content); content.querySelector('#speaking-search')?.focus(); }, 250));
  content.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', () => openTask(content, button.dataset.open)));
}

async function openTask(content, id) {
  stopRecording(true);
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  let task;
  try {
    const data = await api.get(`/api/speaking/${encodeURIComponent(id)}`);
    task = data.task;
    state.current = task;
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  content.innerHTML = `
    <button class="btn btn-sm btn-ghost mb-16" id="back-list">${icon('arrow-left', 16)} Все темы</button>
    <div class="material-detail-head">
      <div class="row">${levelBadge(task.level)}<span class="badge">${escapeHtml(task.category)}</span><span class="badge">${task.minSeconds} сек</span></div>
      <h1>${escapeHtml(task.title)}</h1>
      <p>${escapeHtml(task.description)}</p>
    </div>
    <div class="grid-2" style="align-items:start">
      <div class="stack">
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('circle-help', 18)} Вопросы</div><div class="card-subtitle">Ответьте на все пункты</div></div>
          <div class="speak-questions">${(task.questions || []).map((question, index) => `<div class="speak-question"><span class="num">${index + 1}</span><div><div>${escapeHtml(question)}</div>${task.sampleAnswers?.[index] ? `<div class="answer-reveal">${escapeHtml(task.sampleAnswers[index])}</div>` : ''}</div></div>`).join('')}</div>
        </div>
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('messages-square', 18)} Полезные фразы</div><button class="btn btn-sm btn-ghost" id="hide-phrases">${icon('eye-off', 15)} Скрыть</button></div>
          <div class="phrase-cloud" id="phrase-cloud">${(task.usefulPhrases || []).map((phrase) => `<button class="phrase-chip" data-say="${escapeHtml(phrase)}">${escapeHtml(phrase)} ${icon('volume-2', 11)}</button>`).join('')}</div>
        </div>
        <div class="card card-pad">
          <div class="card-title mb-12">${icon('message-circle', 18)} Образец диалога</div>
          <div class="dialogue-list">${(task.dialogue || []).map((line) => `<div class="dialogue-line"><span class="speaker">${escapeHtml(line.speaker)}</span><span>${escapeHtml(line.line)}</span></div>`).join('')}</div>
        </div>
      </div>
      <div class="stack">
        <div class="card card-pad">
          <div class="task-instruction"><strong>Задание</strong><p class="text-small text-muted mt-8">${escapeHtml(task.task)}</p></div>
          <div class="recorder-box mt-16">
            <div class="recorder-timer" id="recorder-timer">00:00</div>
            <div class="recorder-status" id="recorder-status">Микрофон выключен</div>
            <div class="row mt-12" style="justify-content:center;flex-wrap:wrap">
              <button class="btn btn-primary" id="record-start">${icon('mic', 17)} Начать запись</button>
              <button class="btn btn-danger hidden" id="record-stop">${icon('square', 15)} Остановить</button>
            </div>
            <div class="text-xs text-muted mt-12">Браузер запросит доступ к микрофону. Записи хранятся приватно и доступны только вам.</div>
          </div>
        </div>
        <div class="card card-pad">
          <div class="card-header"><div><div class="card-title">${icon('history', 18)} Мои записи</div><div class="card-subtitle">${task.recordings.length} сохранено</div></div></div>
          <div class="recording-list" id="recordings">${task.recordings.length ? task.recordings.map((recording) => `<div class="recording-item"><audio controls src="/api/speaking/recordings/${recording.id}" preload="none"></audio><span class="text-xs text-muted">${formatDate(recording.createdAt)}</span><button class="btn btn-sm btn-ghost" data-delete="${recording.id}" aria-label="Удалить">${icon('trash-2', 14)}</button></div>`).join('') : '<p class="text-small text-muted">Пока нет записей. Начните с 60 секунд.</p>'}</div>
        </div>
      </div>
    </div>
  `;
  refreshIcons();
  content.querySelector('#back-list')?.addEventListener('click', () => {
    history.replaceState(null, '', '/pages/speaking.html');
    listHtml(content);
    load();
  });
  content.querySelectorAll('[data-say]').forEach((button) => button.addEventListener('click', () => speak(button.dataset.say)));
  content.querySelector('#hide-phrases')?.addEventListener('click', (event) => {
    const cloud = content.querySelector('#phrase-cloud');
    const hidden = cloud.classList.toggle('hidden');
    event.currentTarget.innerHTML = `${icon(hidden ? 'eye' : 'eye-off', 15)} ${hidden ? 'Показать' : 'Скрыть'}`;
  });
  content.querySelector('#record-start')?.addEventListener('click', () => startRecording(content));
  content.querySelector('#record-stop')?.addEventListener('click', () => stopRecordingAndSave(content));
  content.querySelectorAll('[data-delete]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!confirm('Удалить эту запись?')) return;
      try {
        await api.delete(`/api/speaking/recordings/${button.dataset.delete}`);
        toast('Запись удалена', 'success');
        await openTask(content, task.id);
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

async function startRecording(content) {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.stream = stream;
    const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
    state.recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    state.chunks = [];
    state.recorder.ondataavailable = (event) => { if (event.data.size) state.chunks.push(event.data); };
    state.recorder.start();
    state.startedAt = Date.now();
    content.querySelector('#record-start').classList.add('hidden');
    content.querySelector('#record-stop').classList.remove('hidden');
    content.querySelector('#recorder-status').innerHTML = '<span class="recorder-dot"></span>Идёт запись...';
    state.timer = setInterval(() => {
      const seconds = Math.floor((Date.now() - state.startedAt) / 1000);
      const timer = content.querySelector('#recorder-timer');
      if (timer) timer.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
      if (seconds >= 300) stopRecordingAndSave(content);
    }, 500);
  } catch (error) {
    const message = error.name === 'NotAllowedError' ? 'Разрешение на микрофон отклонено. Разрешите доступ в настройках браузера.' : 'Не удалось включить микрофон.';
    toast(message, 'error');
  }
}

function stopRecording(silent = false) {
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  if (state.recorder && state.recorder.state !== 'inactive') {
    try { state.recorder.stop(); } catch {}
  }
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }
  if (silent) state.chunks = [];
}

async function stopRecordingAndSave(content) {
  if (!state.recorder || !state.current) return;
  const durationSec = Math.floor((Date.now() - state.startedAt) / 1000);
  state.recorder.onstop = async () => {
    const blob = new Blob(state.chunks, { type: state.recorder.mimeType || 'audio/webm' });
    const formData = new FormData();
    formData.append('audio', blob, `recording.${blob.type.includes('mp4') ? 'm4a' : 'webm'}`);
    formData.append('durationSec', String(durationSec));
    try {
      await api.upload(`/api/speaking/${encodeURIComponent(state.current.id)}/recordings`, formData);
      toast('Запись сохранена, +25 XP', 'success');
      const taskId = state.current.id;
      stopRecording(true);
      await openTask(content, taskId);
    } catch (error) {
      toast(error.message, 'error');
      stopRecording(true);
    }
  };
  state.recorder.stop();
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }
  content.querySelector('#recorder-status')?.replaceChildren(document.createTextNode('Сохраняем запись...'));
}

async function load() {
  const data = await api.get('/api/speaking');
  state.items = data.items;
}

async function init() {
  const { content } = await mountLayout({ active: 'speaking', title: 'Говорение', subtitle: '100 разговорных тем с записью голоса' });
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  try {
    await load();
    const id = new URLSearchParams(location.search).get('id');
    if (id) await openTask(content, id);
    else listHtml(content);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

window.addEventListener('beforeunload', () => stopRecording(true));
init().catch((error) => toast(error.message || 'Ошибка загрузки', 'error'));
