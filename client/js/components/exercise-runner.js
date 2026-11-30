import { api } from '../api.js';
import { escapeHtml, icon, openModal, refreshIcons, toast } from '../ui.js';
import { mountQuiz } from '../quiz.js';

export async function openExercise(idOrSlug, { onComplete } = {}) {
  const modal = openModal(`
    <div class="modal-header">
      <div><span class="eyebrow">Упражнение</span><h3 id="exercise-modal-title">Загрузка...</h3></div>
      <button class="btn btn-icon btn-ghost" data-close aria-label="Закрыть">${icon('x', 18)}</button>
    </div>
    <div id="exercise-modal-body"><div class="skeleton" style="height:260px"></div></div>
  `, { wide: true });
  try {
    const { exercise } = await api.get(`/api/exercises/${encodeURIComponent(idOrSlug)}`);
    modal.element.querySelector('#exercise-modal-title').textContent = exercise.title;
    const body = modal.element.querySelector('#exercise-modal-body');
    body.innerHTML = `<p class="text-muted text-small mb-16">${escapeHtml(exercise.instruction)}</p><div id="exercise-quiz"></div>`;
    mountQuiz(body.querySelector('#exercise-quiz'), {
      questions: exercise.questions,
      submitLabel: 'Проверить упражнение',
      submit: (answers, meta) => api.post(`/api/exercises/${encodeURIComponent(exercise.id)}/submit`, {
        answers,
        durationSec: meta.durationSec,
        responseTimes: meta.responseTimes,
      }),
      onResult: (result) => {
        if (onComplete) onComplete(result);
      },
    });
    refreshIcons();
  } catch (error) {
    modal.element.querySelector('#exercise-modal-body').innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    toast(error.message, 'error');
  }
  return modal;
}
