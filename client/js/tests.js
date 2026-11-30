import { api } from './api.js';
import { mountLayout } from './layout.js';
import { mountQuiz } from './quiz.js';
import { escapeHtml, formatDate, icon, levelBadge, refreshIcons, toast } from './ui.js';

const state = { tests: [], filter: 'all', current: null };

const TYPE_LABEL = {
  DIAGNOSTIC: 'Диагностика',
  WEEKLY: 'Недельный тест',
  MODULE: 'Модульный тест',
  INTERMEDIATE: 'Аттестация',
  FINAL: 'Финальный экзамен',
};

function testRow(test, content) {
  const iconName = test.type === 'FINAL' || test.type === 'INTERMEDIATE' ? 'graduation-cap' : test.type === 'DIAGNOSTIC' ? 'stethoscope' : 'clipboard-check';
  const tone = test.type === 'FINAL' || test.type === 'INTERMEDIATE' ? 'exam' : test.type === 'DIAGNOSTIC' ? 'diagnostic' : '';
  return `<div class="test-row">
    <span class="test-icon ${tone}">${icon(iconName, 20)}</span>
    <span class="test-info">
      <strong>${escapeHtml(test.title)}</strong>
      <span>${test.questionCount} вопросов · ${test.timeLimitMin} мин · порог ${test.passScore}% ${test.attempts.length ? `· последняя попытка ${test.attempts[0].score}/${test.attempts[0].maxScore}` : ''}</span>
    </span>
    <span class="test-meta">
      ${levelBadge(test.level)}
      ${test.passed ? '<span class="badge badge-primary">Пройден</span>' : test.attempts.length ? '<span class="badge badge-warning">Есть попытка</span>' : '<span class="badge">Не начат</span>'}
      <button class="btn btn-sm btn-primary" data-test="${encodeURIComponent(test.slug)}">${test.attempts.length ? 'Пройти снова' : 'Начать'}</button>
    </span>
  </div>`;
}

function listHtml(content) {
  const filtered = state.tests.filter((test) => {
    if (state.filter === 'all') return true;
    if (state.filter === 'weekly') return test.type === 'WEEKLY';
    return test.type === state.filter;
  });
  const groups = [
    { title: 'Диагностика и аттестации', items: filtered.filter((test) => ['DIAGNOSTIC', 'INTERMEDIATE', 'FINAL'].includes(test.type)) },
    { title: 'Расширенные проверки модулей', items: filtered.filter((test) => test.type === 'MODULE') },
    { title: 'Еженедельные контрольные', items: filtered.filter((test) => test.type === 'WEEKLY') },
  ].filter((group) => group.items.length);

  content.innerHTML = `
    <div class="page-head">
      <div><h1>Тесты и аттестации</h1><p>Еженедельные проверки, промежуточные аттестации A1/A2 и финальный экзамен B1. Все ответы проверяются на сервере.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/statistics.html">${icon('chart-no-axes-combined', 17)} Результаты</a></div>
    </div>
    <div class="grammar-toolbar">
      ${[
        ['all', 'Все'], ['WEEKLY', 'Недельные'], ['MODULE', 'Модульные'], ['DIAGNOSTIC', 'Диагностика'], ['INTERMEDIATE', 'Аттестации'], ['FINAL', 'Финальный'],
      ].map(([value, label]) => `<button class="chip ${state.filter === value ? 'active' : ''}" data-filter="${value}">${label}</button>`).join('')}
    </div>
    ${groups.map((group) => `<div class="mb-24"><h2 class="mb-12" style="font-size:1.05rem">${group.title}</h2><div class="test-list">${group.items.map((test) => testRow(test, content)).join('')}</div></div>`).join('')}
    ${!filtered.length ? '<div class="empty"><h3>Тестов нет</h3></div>' : ''}
  `;
  refreshIcons();
  content.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => { state.filter = button.dataset.filter; listHtml(content); }));
  content.querySelectorAll('[data-test]').forEach((button) => button.addEventListener('click', () => openTest(content, button.dataset.test)));
}

async function openTest(content, id) {
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  let test;
  try {
    const data = await api.get(`/api/tests/${encodeURIComponent(id)}`);
    test = data.test;
    state.current = test;
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  content.innerHTML = `
    <button class="btn btn-sm btn-ghost mb-16" id="back-tests">${icon('arrow-left', 16)} К тестам</button>
    <div class="page-head">
      <div>
        <div class="row mb-8">${levelBadge(test.level)}<span class="badge">${TYPE_LABEL[test.type] || test.type}</span><span class="badge">${test.timeLimitMin} мин</span><span class="badge">${test.questions.length} вопросов</span></div>
        <h1>${escapeHtml(test.title)}</h1>
        <p>${escapeHtml(test.description)}</p>
      </div>
    </div>
    ${test.type === 'FINAL' || test.type === 'INTERMEDIATE' ? `<div class="alert alert-warning mb-16">${icon('graduation-cap', 18)}<div><strong>Аттестация.</strong> Порог — ${test.passScore}%. Результат сохраняется и влияет на ваш текущий уровень.</div></div>` : ''}
    <div id="test-root"></div>
  `;
  refreshIcons();
  const quiz = mountQuiz(document.getElementById('test-root'), {
    questions: test.questions,
    submitLabel: 'Завершить тест',
    examMode: true,
    timeLimitMin: test.timeLimitMin,
    submit: (answers, meta) => api.post(`/api/tests/${encodeURIComponent(test.id)}/submit`, { answers, durationSec: meta.durationSec }),
    onResult: (result) => {
      if (test.type === 'DIAGNOSTIC' && result.diagnostics) {
        const extra = document.createElement('div');
        extra.innerHTML = `<div class="card card-pad mt-24"><div class="card-title mb-12">${icon('compass', 18)} Ваша стартовая точка</div>
          <p class="text-small text-muted">Рекомендуемая неделя старта: <strong>${result.diagnostics.startWeek}</strong>. Фокус: ${(result.diagnostics.topics || []).slice(0, 4).map((topic) => escapeHtml(topic.titleRu || topic.title)).join(', ') || 'базовые темы A1'}.</p>
          <a class="btn btn-primary mt-16" href="/pages/dashboard.html">${icon('play', 17)} Перейти к обучению</a></div>`;
        const resultRoot = content.querySelector('.quiz-result');
        resultRoot?.querySelector('.result-hero')?.after(extra);
      }
    },
  });
  content.querySelector('#back-tests')?.addEventListener('click', () => {
    quiz.destroy();
    history.replaceState(null, '', '/pages/tests.html');
    listHtml(content);
    load();
  });
}

async function load() {
  const data = await api.get('/api/tests');
  state.tests = data.tests;
}

async function init() {
  const { content } = await mountLayout({ active: 'tests', title: 'Тесты', subtitle: 'Проверка знаний и аттестации' });
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  try {
    await load();
    const id = new URLSearchParams(location.search).get('id');
    if (id) await openTest(content, id);
    else listHtml(content);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка загрузки тестов', 'error'));
