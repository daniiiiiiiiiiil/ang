import { api } from './api.js';
import { mountLayout } from './layout.js';
import { mountQuiz } from './quiz.js';
import { escapeHtml, icon, levelBadge, refreshIcons, toast } from './ui.js';

async function init() {
  const id = new URLSearchParams(location.search).get('id');
  const { content } = await mountLayout({ active: 'grammar', title: 'Практика', subtitle: 'Упражнение с проверкой на сервере' });
  if (!id) {
    content.innerHTML = `<div class="empty"><div class="empty-icon">${icon('pencil-line', 26)}</div><h3>Упражнение не выбрано</h3><p>Откройте урок или выберите упражнение в программе.</p><a class="btn btn-primary mt-16" href="/pages/course.html">К программе</a></div>`;
    return;
  }
  content.innerHTML = '<div class="skeleton" style="height:420px"></div>';
  try {
    const { exercise } = await api.get(`/api/exercises/${encodeURIComponent(id)}`);
    content.innerHTML = `
      <div class="page-head">
        <div>
          <div class="row mb-8">${levelBadge(exercise.level)}<span class="badge">${exercise.questions.length} вопросов</span><span class="badge">${exercise.xp} XP</span></div>
          <h1>${escapeHtml(exercise.title)}</h1>
          <p>${escapeHtml(exercise.instruction)}</p>
        </div>
        <div class="page-actions"><a class="btn btn-outline" href="/pages/course.html">${icon('arrow-left', 17)} К программе</a></div>
      </div>
      <div id="practice-root"></div>
    `;
    mountQuiz(document.getElementById('practice-root'), {
      questions: exercise.questions,
      submitLabel: 'Проверить упражнение',
      submit: (answers, meta) => api.post(`/api/exercises/${encodeURIComponent(exercise.id)}/submit`, {
        answers,
        durationSec: meta.durationSec,
        responseTimes: meta.responseTimes,
      }),
    });
    refreshIcons();
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка загрузки', 'error'));
