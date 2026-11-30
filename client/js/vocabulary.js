import { api } from './api.js';
import { mountLayout } from './layout.js';
import { debounce, escapeHtml, icon, levelBadge, refreshIcons, speak, toast } from './ui.js';

const state = {
  tab: new URLSearchParams(location.search).get('tab') || 'dictionary',
  categories: [],
  stats: { all: 0, due: 0, known: 0, learning: 0, favorites: 0 },
  category: '',
  level: '',
  search: '',
  page: 1,
  pages: 1,
  words: [],
  favorites: [],
  queue: [],
  queueIndex: 0,
  reviewAnswer: null,
  reviewResult: null,
  reviewCorrect: 0,
  reviewStartedAt: 0,
};

const POS_LABELS = {
  noun: 'сущ.', verb: 'глаг.', adjective: 'прил.', adverb: 'нареч.', preposition: 'предлог',
  pronoun: 'мест.', determiner: 'детерм.', conjunction: 'союз', number: 'числ.', modal: 'модальн.',
  phrase: 'выраж.', interjection: 'межд.', particle: 'частица', word: 'слово',
};

function statusLabel(userState) {
  if (!userState) return '<span class="word-status">не добавлено</span>';
  if (userState.status === 'KNOWN') return '<span class="word-status known">изучено</span>';
  return '<span class="word-status learning">в изучении</span>';
}

function wordCard(word) {
  const stateInfo = word.userState;
  return `<article class="card word-card">
    <div class="word-card-head">
      <div class="word-main">
        <strong>${escapeHtml(word.word)}</strong>
        ${word.ipa ? `<span class="ipa">/${escapeHtml(word.ipa.replace(/^\/|\/$/g, ''))}/</span>` : ''}
        ${word.pos ? `<span class="pos">${escapeHtml(POS_LABELS[word.pos] || word.pos)}</span>` : ''}
        <div class="word-translation">${escapeHtml(word.translation)}</div>
      </div>
      ${levelBadge(word.level)}
    </div>
    <div class="word-example">${escapeHtml(word.example)}<div class="ru">${escapeHtml(word.exampleRu)}</div></div>
    <div class="row-between">
      ${statusLabel(stateInfo)}
      <div class="word-actions">
        <button class="btn btn-sm btn-ghost" data-speak="${escapeHtml(word.word)}" title="Произнести">${icon('volume-2', 15)}</button>
        <button class="btn btn-sm ${stateInfo ? 'btn-ghost' : 'btn-soft'}" data-add="${word.id}" ${stateInfo ? 'disabled' : ''} title="Добавить в словарь">${icon(stateInfo ? 'check' : 'plus', 15)}</button>
        <button class="btn btn-sm btn-ghost" data-fav="${word.id}" title="В избранное">${icon(stateInfo?.favorite ? 'bookmark-check' : 'bookmark', 15)}</button>
      </div>
    </div>
  </article>`;
}

function statsTop() {
  return `<div class="vocab-top">
    <div class="vocab-stat"><strong>${state.stats.all}</strong><span>слов в вашем словаре</span></div>
    <div class="vocab-stat"><strong>${state.stats.known}</strong><span>уверенно изучено</span></div>
    <div class="vocab-stat"><strong>${state.stats.due}</strong><span>ждут повторения</span></div>
    <div class="vocab-stat"><strong>${state.stats.favorites}</strong><span>в избранном</span></div>
  </div>`;
}

function dictionaryHtml() {
  return `
    ${statsTop()}
    <div class="vocab-toolbar">
      <div class="input-group" style="flex:1;min-width:220px">
        ${icon('search', 18)}
        <input class="input" id="vocab-search" placeholder="Найти слово или перевод..." value="${escapeHtml(state.search)}">
      </div>
      ${['', 'A1', 'A2', 'B1'].map((level) => `<button class="chip ${state.level === level ? 'active' : ''}" data-level="${level}">${level || 'Все'}</button>`).join('')}
    </div>
    <div class="vocab-layout">
      <aside class="category-list">
        <button class="category-item ${!state.category ? 'active' : ''}" data-category="">Все категории</button>
        ${state.categories.map((category) => `<button class="category-item ${state.category === category.slug ? 'active' : ''}" data-category="${escapeHtml(category.slug)}">${escapeHtml(category.titleRu)}<span class="count">${category.wordCount}</span></button>`).join('')}
      </aside>
      <div>
        ${state.words.length ? `<div class="word-grid">${state.words.map(wordCard).join('')}</div>` : `<div class="empty"><div class="empty-icon">${icon('search-x', 26)}</div><h3>Ничего не найдено</h3><p>Попробуйте другой запрос или категорию.</p></div>`}
        <div class="pagination">
          <button class="btn btn-sm btn-outline" id="vocab-prev" ${state.page <= 1 ? 'disabled' : ''}>${icon('arrow-left', 15)} Назад</button>
          <span>Страница ${state.page} из ${state.pages || 1}</span>
          <button class="btn btn-sm btn-outline" id="vocab-next" ${state.page >= state.pages ? 'disabled' : ''}>Вперёд ${icon('arrow-right', 15)}</button>
        </div>
      </div>
    </div>
  `;
}

function favoritesHtml() {
  return `<div class="page-head"><div><h1>Избранные слова</h1><p>Слова, которые вы отметили, чтобы вернуться к ним позже.</p></div><div class="page-actions"><button class="btn btn-primary" data-tab="review">${icon('rotate-ccw', 17)} Повторение</button></div></div>
    ${state.favorites.length ? `<div class="word-grid">${state.favorites.map(wordCard).join('')}</div>` : `<div class="empty"><div class="empty-icon">${icon('bookmark', 26)}</div><h3>Пока нет избранных слов</h3><p>Нажмите на закладку у слова в словаре — оно появится здесь.</p><button class="btn btn-primary mt-16" data-tab="dictionary">Открыть словарь</button></div>`}`;
}

function reviewHtml() {
  const item = state.queue[state.queueIndex];
  if (!item) {
    const finished = state.reviewCorrect > 0;
    return `<div class="review-shell">
      <div class="card review-done">
        <div class="empty-icon" style="margin:0 auto 14px">${icon('party-popper', 26)}</div>
        <div class="big">${finished ? `${state.reviewCorrect}` : '0'}</div>
        <h2>${finished ? 'Повторение завершено' : 'На сегодня всё'}</h2>
        <p class="text-muted">${finished ? `Правильных ответов: ${state.reviewCorrect}. Следующая партия карточек будет доступна по расписанию SM-2.` : 'Нет слов, которые нужно повторить прямо сейчас. Добавьте новые слова или вернитесь позже.'}</p>
        <div class="row mt-24" style="justify-content:center;flex-wrap:wrap">
          <button class="btn btn-primary" data-tab="dictionary">${icon('plus', 17)} Добавить слова</button>
          <button class="btn btn-outline" id="review-reload">${icon('refresh-ccw', 17)} Проверить ещё раз</button>
        </div>
      </div>
    </div>`;
  }

  const total = state.queue.length;
  const number = state.queueIndex + 1;
  const percent = Math.round(((number - 1) / total) * 100);
  let body = '';
  if (item.mode === 'en-ru') {
    body = `<div class="review-options">${(item.options || []).map((option) => {
      const cls = state.reviewResult ? (option === state.reviewResult.correctTranslation ? 'correct' : option === state.reviewAnswer ? 'wrong' : '') : '';
      return `<button class="review-option ${cls}" data-review-answer="${escapeHtml(option)}" ${state.reviewResult ? 'disabled' : ''}>${escapeHtml(option)}</button>`;
    }).join('')}</div>`;
  } else {
    body = `<div class="review-input">
      ${item.mode === 'context' ? `<div class="review-context">${escapeHtml(item.example)}</div><div class="text-small text-muted mb-12">Перевод: ${escapeHtml(item.translation)}</div>` : ''}
      <input class="input" id="review-input" placeholder="${item.mode === 'context' ? 'Впишите пропущенное слово' : 'Напишите по-английски'}" value="${escapeHtml(state.reviewAnswer || '')}" ${state.reviewResult ? 'disabled' : ''}>
      ${!state.reviewResult ? '<button class="btn btn-primary btn-block mt-12" id="review-check">Проверить</button>' : ''}
    </div>`;
  }

  return `<div class="review-shell">
    <div class="review-progress">
      <span class="text-xs text-muted" style="white-space:nowrap">${number} / ${total}</span>
      <div class="progress thin"><span style="width:${percent}%"></span></div>
      <span class="badge">${item.mode === 'en-ru' ? 'EN → RU' : item.mode === 'ru-en' ? 'RU → EN' : 'контекст'}</span>
    </div>
    <div class="card review-card">
      <div class="review-label">${item.mode === 'en-ru' ? 'Переведите слово' : item.mode === 'ru-en' ? 'Вспомните слово' : 'Вставьте слово в контекст'}</div>
      ${item.mode === 'en-ru' ? `<div class="review-word">${escapeHtml(item.word)}</div>${item.ipa ? `<div class="review-ipa">/${escapeHtml(item.ipa)}/</div>` : ''}` : ''}
      ${item.mode === 'ru-en' ? `<div class="review-word" style="font-family:var(--font-sans);font-size:1.5rem">${escapeHtml(item.translation)}</div>` : ''}
      <div class="review-prompt">${escapeHtml(item.prompt)}</div>
      ${body}
      ${state.reviewResult ? `<div class="review-feedback ${state.reviewResult.correct ? 'correct' : 'wrong'}">
        <strong>${state.reviewResult.correct ? 'Верно' : 'Пока неверно'}</strong>
        ${state.reviewResult.correct ? `Следующее повторение через ${state.reviewResult.intervalDays} дн.` : `Правильный ответ: ${escapeHtml(item.mode === 'en-ru' ? state.reviewResult.correctTranslation : state.reviewResult.correctAnswer)}. Вернёмся к слову завтра.`}
        <div class="mt-8" style="opacity:.85">${escapeHtml(state.reviewResult.explanation || '')}</div>
      </div><button class="btn btn-primary btn-block review-next" id="review-next">${state.queueIndex + 1 < total ? 'Следующее слово' : 'Завершить повторение'} ${icon('arrow-right', 17)}</button>` : ''}
    </div>
  </div>`;
}

function render(content) {
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Словарь</h1><p>1900 слов и выражений A1–B1. Добавляйте слова в личный словарь и повторяйте их по расписанию SM-2.</p></div>
      <div class="page-actions"><button class="btn btn-primary" data-tab="review">${icon('rotate-ccw', 17)} Повторение${state.stats.due ? ` · ${state.stats.due}` : ''}</button></div>
    </div>
    <div class="tabs mb-24">
      <button class="tab ${state.tab === 'dictionary' ? 'active' : ''}" data-tab="dictionary">Словарь</button>
      <button class="tab ${state.tab === 'review' ? 'active' : ''}" data-tab="review">Повторение сегодня ${state.stats.due ? `<span class="badge badge-accent" style="margin-left:5px">${state.stats.due}</span>` : ''}</button>
      <button class="tab ${state.tab === 'favorites' ? 'active' : ''}" data-tab="favorites">Избранное</button>
    </div>
    <div id="vocab-content">${state.tab === 'dictionary' ? dictionaryHtml() : state.tab === 'favorites' ? favoritesHtml() : reviewHtml()}</div>
  `;
  refreshIcons();
  bind(content);
}

function bind(content) {
  content.querySelectorAll('[data-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      state.tab = button.dataset.tab;
      history.replaceState(null, '', `?tab=${state.tab}`);
      if (state.tab === 'review') loadReview();
      if (state.tab === 'favorites') loadFavorites();
      render(content);
    });
  });

  if (state.tab === 'dictionary') {
    content.querySelectorAll('[data-category]').forEach((button) => {
      button.addEventListener('click', () => {
        state.category = button.dataset.category;
        state.page = 1;
        loadWords();
      });
    });
    content.querySelectorAll('[data-level]').forEach((button) => {
      button.addEventListener('click', () => {
        state.level = button.dataset.level;
        state.page = 1;
        loadWords();
      });
    });
    const search = content.querySelector('#vocab-search');
    search?.addEventListener('input', debounce(() => {
      state.search = search.value.trim();
      state.page = 1;
      loadWords();
    }, 300));
    content.querySelector('#vocab-prev')?.addEventListener('click', () => {
      if (state.page > 1) {
        state.page -= 1;
        loadWords();
      }
    });
    content.querySelector('#vocab-next')?.addEventListener('click', () => {
      if (state.page < state.pages) {
        state.page += 1;
        loadWords();
      }
    });
  }

  if (state.tab === 'review') {
    content.querySelectorAll('[data-review-answer]').forEach((button) => {
      button.addEventListener('click', () => {
        state.reviewAnswer = button.dataset.reviewAnswer;
        submitReview(content);
      });
    });
    content.querySelector('#review-check')?.addEventListener('click', () => {
      const input = content.querySelector('#review-input');
      state.reviewAnswer = input?.value?.trim() || '';
      submitReview(content);
    });
    content.querySelector('#review-input')?.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        state.reviewAnswer = event.target.value.trim();
        submitReview(content);
      }
    });
    content.querySelector('#review-next')?.addEventListener('click', () => {
      state.queueIndex += 1;
      state.reviewResult = null;
      state.reviewAnswer = null;
      state.reviewStartedAt = Date.now();
      render(content);
    });
    content.querySelector('#review-reload')?.addEventListener('click', loadReview);
  }

  content.querySelectorAll('[data-speak]').forEach((button) => {
    button.addEventListener('click', () => speak(button.dataset.speak));
  });
  content.querySelectorAll('[data-add]').forEach((button) => {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await api.post(`/api/vocabulary/${button.dataset.add}/add`);
        toast('Слово добавлено в личный словарь', 'success');
        await loadStats();
        await loadWords();
      } catch (error) {
        toast(error.message, 'error');
        button.disabled = false;
      }
    });
  });
  content.querySelectorAll('[data-fav]').forEach((button) => {
    button.addEventListener('click', async () => {
      try {
        await api.post(`/api/vocabulary/${button.dataset.fav}/favorite`);
        toast('Избранное обновлено', 'success');
        if (state.tab === 'favorites') await loadFavorites();
        else await loadWords();
      } catch (error) {
        toast(error.message, 'error');
      }
    });
  });
}

async function loadStats() {
  try {
    state.stats = await api.get('/api/vocabulary/stats');
  } catch {}
}

async function loadWords() {
  const params = new URLSearchParams({ page: state.page, limit: 20 });
  if (state.category) params.set('category', state.category);
  if (state.level) params.set('level', state.level);
  if (state.search) params.set('search', state.search);
  try {
    const data = await api.get(`/api/vocabulary?${params}`);
    state.words = data.items;
    state.page = data.page;
    state.pages = data.pages;
    render(document.getElementById('page-content'));
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadFavorites() {
  try {
    const data = await api.get('/api/vocabulary/favorites');
    state.favorites = data.items;
    render(document.getElementById('page-content'));
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadReview() {
  state.tab = 'review';
  try {
    const data = await api.get('/api/vocabulary/review?limit=20');
    state.queue = data.items;
    state.queueIndex = 0;
    state.reviewResult = null;
    state.reviewAnswer = null;
    state.reviewCorrect = 0;
    state.reviewStartedAt = Date.now();
    render(document.getElementById('page-content'));
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitReview(content) {
  const item = state.queue[state.queueIndex];
  if (!item || state.reviewResult) return;
  if (!state.reviewAnswer) {
    toast('Сначала введите или выберите ответ', 'error');
    return;
  }
  try {
    const result = await api.post('/api/vocabulary/review', {
      wordId: item.wordId,
      mode: item.mode,
      answer: state.reviewAnswer,
      responseMs: Date.now() - state.reviewStartedAt,
    });
    state.reviewResult = result;
    if (result.correct) state.reviewCorrect += 1;
    await loadStats();
    render(content);
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function init() {
  const { content } = await mountLayout({ active: 'vocabulary', title: 'Словарь и повторение', subtitle: '1900 слов, карточки и SM-2' });
  content.innerHTML = '<div class="skeleton" style="height:400px"></div>';
  try {
    const [categories] = await Promise.all([api.get('/api/vocabulary/categories'), loadStats()]);
    state.categories = categories.categories;
    if (state.tab === 'review') await loadReview();
    else if (state.tab === 'favorites') await loadFavorites();
    else {
      await loadWords();
      return;
    }
    render(content);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка словаря', 'error'));
