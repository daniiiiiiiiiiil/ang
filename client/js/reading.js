import { api } from './api.js';
import { mountLayout } from './layout.js';
import { mountQuiz } from './quiz.js';
import { escapeHtml, icon, levelBadge, openModal, refreshIcons, speak, toast } from './ui.js';

const state = { items: [], level: '', category: '', current: null };

function textHtml(text) {
  return String(text || '')
    .split(/\n\n+/)
    .map((paragraph) => {
      const html = paragraph.split(/([A-Za-z][A-Za-z'-]*)/).map((part) => {
        if (/^[A-Za-z][A-Za-z'-]*$/.test(part)) {
          return `<span class="word-clickable" data-word="${escapeHtml(part)}">${escapeHtml(part)}</span>`;
        }
        return escapeHtml(part).replaceAll('\n', '<br>');
      }).join('');
      return `<p>${html}</p>`;
    })
    .join('');
}

function row(item) {
  return `<button class="material-row" data-open="${encodeURIComponent(item.slug)}">
    <span class="material-icon read">${icon('book-open', 20)}</span>
    <span class="material-info"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.description)} · ${item.wordCount} слов · ${item.questionCount} вопросов</span></span>
    <span class="material-meta">${levelBadge(item.level)}<span class="badge">${escapeHtml(item.category)}</span>${icon('chevron-right', 17)}</span>
  </button>`;
}

function listHtml(content) {
  const categories = [...new Set(state.items.map((item) => item.category))].sort();
  const filtered = state.items.filter((item) => (!state.level || item.level === state.level) && (!state.category || item.category === state.category));
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Чтение</h1><p>30 авторских текстов A1–B1. Нажимайте на незнакомые слова, чтобы посмотреть перевод и добавить их в личный словарь.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/writing.html">${icon('pen-line', 17)} Письмо</a></div>
    </div>
    <div class="grammar-toolbar">
      ${['', 'A1', 'A2', 'B1'].map((level) => `<button class="chip ${state.level === level ? 'active' : ''}" data-level="${level}">${level || 'Все'}</button>`).join('')}
      ${categories.map((category) => `<button class="chip ${state.category === category ? 'active' : ''}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('')}
    </div>
    <div class="material-list">${filtered.map(row).join('')}</div>
  `;
  refreshIcons();
  content.querySelectorAll('[data-level]').forEach((button) => button.addEventListener('click', () => { state.level = button.dataset.level; listHtml(content); }));
  content.querySelectorAll('[data-category]').forEach((button) => button.addEventListener('click', () => { state.category = button.dataset.category; listHtml(content); }));
  content.querySelectorAll('[data-open]').forEach((button) => button.addEventListener('click', () => openItem(content, button.dataset.open)));
}

async function openItem(content, id) {
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  let material;
  try {
    const data = await api.get(`/api/reading/${encodeURIComponent(id)}`);
    material = data.material;
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  content.innerHTML = `
    <button class="btn btn-sm btn-ghost mb-16" id="back-list">${icon('arrow-left', 16)} Все тексты</button>
    <div class="material-detail-head">
      <div class="row">${levelBadge(material.level)}<span class="badge">${escapeHtml(material.category)}</span><span class="badge">${material.wordCount} слов</span></div>
      <h1>${escapeHtml(material.title)}</h1>
      <p>${escapeHtml(material.description)}</p>
    </div>
    <div class="grid-2" style="align-items:start">
      <div class="card card-pad">
        <div class="reading-toolbar"><span class="text-xs text-muted">${icon('mouse-pointer-click', 14)} Нажмите на слово для перевода</span></div>
        <article class="reading-text" id="reading-text">${textHtml(material.text)}</article>
      </div>
      <div class="stack">
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('circle-help', 18)} Вопросы</div><div class="card-subtitle">Проверьте понимание</div></div>
          <div id="reading-quiz"></div>
        </div>
        <div class="card card-pad">
          <div class="card-header"><div class="card-title">${icon('languages', 18)} Новые слова</div></div>
          <div class="vocab-chips">${(material.newWords || []).map((word) => `<span class="vocab-chip"><strong>${escapeHtml(word.word)}</strong> — ${escapeHtml(word.translation)}</span>`).join('')}</div>
        </div>
        <div class="card card-pad">
          <div class="card-title mb-8">${icon('message-square-text', 18)} Пересказ</div>
          <p class="text-small text-muted">${escapeHtml(material.summaryTask)}</p>
        </div>
      </div>
    </div>
  `;
  refreshIcons();
  mountQuiz(document.getElementById('reading-quiz'), {
    questions: material.questions,
    submitLabel: 'Проверить понимание',
    submit: (answers) => api.post(`/api/reading/${encodeURIComponent(material.id)}/submit`, { answers }),
  });
  content.querySelector('#back-list')?.addEventListener('click', () => {
    history.replaceState(null, '', '/pages/reading.html');
    listHtml(content);
    load();
  });
  content.querySelectorAll('[data-word]').forEach((span) => {
    span.addEventListener('click', () => lookupWord(span.dataset.word));
  });
}

async function lookupWord(rawWord) {
  const word = rawWord.replace(/^['-]+|['-]+$/g, '');
  if (!word) return;
  try {
    const data = await api.get(`/api/vocabulary?search=${encodeURIComponent(word)}&limit=20`);
    const match = data.items.find((item) => item.word.toLowerCase() === word.toLowerCase());
    if (!match) {
      openCustomWord(word);
      return;
    }
    const modal = openModal(`
      <div class="modal-header">
        <div><span class="eyebrow">Слово из текста</span><h3>${escapeHtml(match.word)}</h3></div>
        <button class="btn btn-icon btn-ghost" data-close aria-label="Закрыть">${icon('x', 18)}</button>
      </div>
      <div class="row mb-16">${levelBadge(match.level)}${match.ipa ? `<span class="text-muted">/${escapeHtml(match.ipa)}/</span>` : ''}<span class="badge">${escapeHtml(match.pos || '')}</span></div>
      <p style="font-size:1.2rem;font-weight:600">${escapeHtml(match.translation)}</p>
      <div class="surface-soft mt-16"><div>${escapeHtml(match.example)}</div><div class="text-small text-muted mt-8">${escapeHtml(match.exampleRu)}</div></div>
      <div class="row mt-16">
        <button class="btn btn-primary" id="add-word" ${match.userState ? 'disabled' : ''}>${icon(match.userState ? 'check' : 'plus', 17)} ${match.userState ? 'Уже в словаре' : 'Добавить в словарь'}</button>
        <button class="btn btn-outline" id="speak-word">${icon('volume-2', 17)} Произнести</button>
      </div>
    `);
    modal.element.querySelector('#speak-word').addEventListener('click', () => speak(match.word));
    modal.element.querySelector('#add-word').addEventListener('click', async (event) => {
      event.currentTarget.disabled = true;
      try {
        await api.post(`/api/vocabulary/${match.id}/add`);
        toast('Слово добавлено в личный словарь', 'success');
        event.currentTarget.innerHTML = `${icon('check', 17)} Добавлено`;
      } catch (error) {
        toast(error.message, 'error');
        event.currentTarget.disabled = false;
      }
    });
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function openCustomWord(word) {
  const modal = openModal(`
    <div class="modal-header">
      <div><span class="eyebrow">Слово из текста</span><h3>${escapeHtml(word)}</h3></div>
      <button class="btn btn-icon btn-ghost" data-close aria-label="Закрыть">${icon('x', 18)}</button>
    </div>
    <div class="alert alert-info mb-16">${icon('info', 18)}<div>Этого слова пока нет в общем словаре. Добавьте его в личный словарь и укажите перевод — оно попадёт в интервальное повторение.</div></div>
    <div class="field mb-12"><label for="custom-translation">Перевод на русский</label><input class="input" id="custom-translation" placeholder="Например: окружающая среда"></div>
    <div class="field"><label for="custom-example">Пример (необязательно)</label><input class="input" id="custom-example" placeholder="The ... is important."></div>
    <div class="row mt-16"><button class="btn btn-primary" id="custom-add">${icon('plus', 17)} Добавить в словарь</button><button class="btn btn-outline" data-close>Отмена</button></div>
  `);
  const input = modal.element.querySelector('#custom-translation');
  input.focus();
  modal.element.querySelector('#custom-add').addEventListener('click', async (event) => {
    const translation = input.value.trim();
    if (!translation) {
      toast('Введите перевод', 'error');
      return;
    }
    event.currentTarget.disabled = true;
    try {
      await api.post('/api/vocabulary/custom', {
        word,
        translation,
        example: modal.element.querySelector('#custom-example').value.trim() || undefined,
      });
      toast('Слово добавлено в личный словарь', 'success');
      modal.close();
    } catch (error) {
      toast(error.message, 'error');
      event.currentTarget.disabled = false;
    }
  });
}

async function load() {
  const data = await api.get('/api/reading');
  state.items = data.items;
}

async function init() {
  const { content } = await mountLayout({ active: 'reading', title: 'Чтение', subtitle: '30 текстов A1–B1' });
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
