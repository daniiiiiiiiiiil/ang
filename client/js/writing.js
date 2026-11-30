import { api } from './api.js';
import { mountLayout } from './layout.js';
import { countWords, debounce, escapeHtml, formatDate, icon, levelBadge, refreshIcons, toast } from './ui.js';

const state = { items: [], level: '', current: null, dirty: false, saveTimer: null, checklist: [] };

function card(item) {
  return `<button class="card card-hover writing-card" data-open="${encodeURIComponent(item.slug)}" style="text-align:left">
    <div class="row-between"><div class="row">${levelBadge(item.level)}<span class="badge">${escapeHtml(item.category)}</span></div>${item.latestSubmission ? `<span class="badge ${item.latestSubmission.status === 'SUBMITTED' ? 'badge-primary' : 'badge-warning'}">${item.latestSubmission.status === 'SUBMITTED' ? 'сдано' : 'черновик'}</span>` : ''}</div>
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.description)}</p>
    <div class="row-between"><span class="text-xs text-muted">${item.minWords}–${item.maxWords} слов</span><span class="link-arrow">Открыть ${icon('arrow-right', 14)}</span></div>
  </button>`;
}

function listHtml(content) {
  const filtered = state.items.filter((item) => !state.level || item.level === state.level);
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Письмо</h1><p>20 письменных заданий A1–B1. Пишите, сохраняйте черновики и сдавайте работы — сервер проверяет объём и сохраняет историю.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/reading.html">${icon('book-open', 17)} Чтение</a></div>
    </div>
    <div class="grammar-toolbar">${['', 'A1', 'A2', 'B1'].map((level) => `<button class="chip ${state.level === level ? 'active' : ''}" data-level="${level}">${level || 'Все'}</button>`).join('')}</div>
    <div class="writing-list">${filtered.map(card).join('')}</div>
    ${!filtered.length ? '<div class="empty"><h3>Заданий нет</h3></div>' : ''}
  `;
  refreshIcons();
  content.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => { state.level = button.dataset.level; listHtml(content); }));
  content.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', () => openTask(content, button.dataset.open)));
}

async function openTask(content, id) {
  state.dirty = false;
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  let task;
  try {
    const data = await api.get(`/api/writing/${encodeURIComponent(id)}`);
    task = data.task;
    state.current = task;
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  const draft = task.submissions.find((submission) => submission.status === 'DRAFT') || task.submissions[0];
  const submitted = task.submissions.filter((submission) => submission.status === 'SUBMITTED');
  state.checklist = draft?.selfAssessment?.checklist || [];
  const text = draft?.content || '';

  content.innerHTML = `
    <button class="btn btn-sm btn-ghost mb-16" id="back-list">${icon('arrow-left', 16)} Все задания</button>
    <div class="material-detail-head">
      <div class="row">${levelBadge(task.level)}<span class="badge">${escapeHtml(task.category)}</span><span class="badge">${task.minWords}–${task.maxWords} слов</span></div>
      <h1>${escapeHtml(task.title)}</h1>
      <p>${escapeHtml(task.description)}</p>
    </div>
    <div class="writing-editor-wrap">
      <div class="stack">
        <div class="card card-pad">
          <div class="card-header"><div><div class="card-title">${icon('pen-line', 18)} Ваш текст</div><div class="card-subtitle" id="writing-status">Черновик сохраняется автоматически</div></div><span class="badge" id="word-badge">0 слов</span></div>
          <textarea class="textarea writing-editor" id="writing-editor" placeholder="Начните писать здесь...">${escapeHtml(text)}</textarea>
          <div class="row-between mt-12">
            <div class="writing-status" id="writing-save-status">${draft ? 'Черновик загружен' : 'Новый текст'}</div>
            <div class="text-xs text-muted">Нужно <span class="writing-count" id="word-count">0</span> / ${task.minWords} слов</div>
          </div>
          <div class="row mt-16" style="flex-wrap:wrap">
            <button class="btn btn-primary" id="submit-writing">${icon('send', 17)} Сдать работу</button>
            <button class="btn btn-outline" id="save-draft">${icon('save', 17)} Сохранить черновик</button>
          </div>
        </div>
        <div class="card card-pad">
          <div class="card-header"><div><div class="card-title">${icon('history', 18)} История работ</div><div class="card-subtitle">${submitted.length} сдано</div></div></div>
          <div class="writing-history">${task.submissions.length ? task.submissions.map((submission) => `<div class="history-item"><span>${submission.status === 'SUBMITTED' ? icon('check-circle-2', 13) : icon('file-edit', 13)} ${submission.status === 'SUBMITTED' ? 'Сдано' : 'Черновик'} · ${submission.wordCount} слов</span><span class="text-xs text-muted">${formatDate(submission.updatedAt, { hour: '2-digit', minute: '2-digit' })}</span></div>`).join('') : '<p class="text-small text-muted">История появится после сохранения.</p>'}</div>
        </div>
      </div>
      <aside class="stack">
        <div class="card card-pad">
          <div class="card-title mb-12">${icon('list-checks', 18)} Инструкция</div>
          <div class="text-small" style="white-space:pre-line;line-height:1.7">${escapeHtml(task.instructions)}</div>
        </div>
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('quote', 18)} Пример</div><button class="btn btn-sm btn-ghost" id="toggle-example">${icon('eye', 15)} Показать</button></div>
          <div class="example-box hidden" id="example-box">${escapeHtml(task.example)}</div>
        </div>
        <div class="card card-pad">
          <div class="card-title mb-12">${icon('sparkles', 18)} Полезные фразы</div>
          <div class="vocab-chips">${(task.usefulPhrases || []).map((phrase) => `<span class="vocab-chip">${escapeHtml(phrase)}</span>`).join('')}</div>
        </div>
        <div class="card card-pad">
          <div class="card-title mb-12">${icon('check-square', 18)} Самопроверка</div>
          <div class="writing-checklist">${(task.checklist || []).map((item, index) => `<label class="writing-check"><input type="checkbox" data-check="${index}" ${state.checklist[index] ? 'checked' : ''}><span>${escapeHtml(item)}</span></label>`).join('')}</div>
        </div>
      </aside>
    </div>
  `;
  refreshIcons();
  const editor = content.querySelector('#writing-editor');
  const wordEl = content.querySelector('#word-count');
  const badge = content.querySelector('#word-badge');
  const saveStatus = content.querySelector('#writing-save-status');

  function updateCount() {
    const words = countWords(editor.value);
    wordEl.textContent = words;
    badge.textContent = `${words} слов`;
    badge.classList.toggle('badge-danger', words > task.maxWords);
  }
  updateCount();

  const autoSave = debounce(async () => {
    if (!state.dirty) return;
    try {
      await api.post('/api/writing/submissions', {
        taskId: task.id,
        content: editor.value,
        status: 'DRAFT',
        selfAssessment: { checklist: state.checklist },
      });
      state.dirty = false;
      saveStatus.textContent = `Черновик сохранён в ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
      saveStatus.classList.add('saved');
    } catch (error) {
      saveStatus.textContent = error.message;
    }
  }, 1800);

  editor.addEventListener('input', () => {
    state.dirty = true;
    updateCount();
    saveStatus.textContent = 'Есть несохранённые изменения...';
    saveStatus.classList.remove('saved');
    autoSave();
  });
  content.querySelectorAll('[data-check]').forEach((checkbox) => {
    checkbox.addEventListener('change', () => {
      state.checklist[Number(checkbox.dataset.check)] = checkbox.checked;
      state.dirty = true;
      autoSave();
    });
  });
  content.querySelector('#save-draft')?.addEventListener('click', async (event) => {
    event.currentTarget.disabled = true;
    try {
      await api.post('/api/writing/submissions', { taskId: task.id, content: editor.value, status: 'DRAFT', selfAssessment: { checklist: state.checklist } });
      state.dirty = false;
      saveStatus.textContent = 'Черновик сохранён';
      saveStatus.classList.add('saved');
      toast('Черновик сохранён', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      event.currentTarget.disabled = false;
    }
  });
  content.querySelector('#submit-writing')?.addEventListener('click', async (event) => {
    const words = countWords(editor.value);
    if (words < task.minWords) {
      toast(`Нужно минимум ${task.minWords} слов. Сейчас ${words}.`, 'error');
      return;
    }
    event.currentTarget.disabled = true;
    try {
      await api.post('/api/writing/submissions', { taskId: task.id, content: editor.value, status: 'SUBMITTED', selfAssessment: { checklist: state.checklist } });
      state.dirty = false;
      toast('Работа сдана! Проверьте её по критериям самопроверки.', 'success');
      await openTask(content, task.slug);
    } catch (error) {
      toast(error.message, 'error');
      event.currentTarget.disabled = false;
    }
  });
  content.querySelector('#toggle-example')?.addEventListener('click', (event) => {
    const box = content.querySelector('#example-box');
    const hidden = box.classList.toggle('hidden');
    event.currentTarget.innerHTML = `${icon(hidden ? 'eye' : 'eye-off', 15)} ${hidden ? 'Показать' : 'Скрыть'}`;
  });
  content.querySelector('#back-list')?.addEventListener('click', async () => {
    if (state.dirty) await autoSave();
    history.replaceState(null, '', '/pages/writing.html');
    listHtml(content);
    load();
  });
}

async function load() {
  const data = await api.get('/api/writing');
  state.items = data.items;
}

async function init() {
  const { content } = await mountLayout({ active: 'writing', title: 'Письмо', subtitle: '20 заданий с черновиками и историей' });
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

window.addEventListener('beforeunload', (event) => {
  if (state.dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});
init().catch((error) => toast(error.message || 'Ошибка загрузки', 'error'));
