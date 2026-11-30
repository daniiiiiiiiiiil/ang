import { api } from './api.js';
import { openExercise } from './components/exercise-runner.js';
import { mountLayout } from './layout.js';
import { escapeHtml, icon, refreshIcons, toast } from './ui.js';

async function init() {
  const { content } = await mountLayout({ active: 'weak-spots', title: 'Мои слабые места', subtitle: 'Адаптивные рекомендации по реальным ответам' });
  content.innerHTML = '<div class="skeleton" style="height:400px"></div>';
  let data;
  try {
    data = await api.get('/api/statistics/weak-spots');
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  const topics = data.weakTopics || [];
  const skills = data.weakSkills || [];
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Слабые места</h1><p>${escapeHtml(data.summary)} Рекомендации обновляются после каждого упражнения и теста.</p></div>
      <div class="page-actions"><button class="btn btn-primary" id="go-review">${icon('rotate-ccw', 17)} Повторить слова${data.dueCount ? ` · ${data.dueCount}` : ''}</button></div>
    </div>
    <div class="stats-grid">
      <div class="card stat-card"><div class="stat-icon warning">${icon('target', 20)}</div><div class="stat-value">${topics.length}</div><div class="stat-label">тем требуют внимания</div></div>
      <div class="card stat-card"><div class="stat-icon blue">${icon('radar', 20)}</div><div class="stat-value">${skills.length}</div><div class="stat-label">навыков ниже 70%</div></div>
      <div class="card stat-card"><div class="stat-icon accent">${icon('languages', 20)}</div><div class="stat-value">${data.dueCount}</div><div class="stat-label">слов к повторению</div></div>
      <div class="card stat-card"><div class="stat-icon">${icon('clock', 20)}</div><div class="stat-value">${data.nextExercise ? '1' : '0'}</div><div class="stat-label">рекомендованное упражнение</div></div>
    </div>
    ${topics.length ? `<section class="mt-24"><h2 class="mb-12" style="font-size:1.1rem">Грамматика и лексика</h2><div class="weak-topic-grid">${topics.map((topic) => `
      <article class="card weak-topic">
        <div class="row-between"><h3>${escapeHtml(topic.title)}</h3><span class="badge ${topic.accuracy < 50 ? 'badge-danger' : 'badge-warning'}">${topic.accuracy}%</span></div>
        <p>${escapeHtml(topic.titleEn || '')} · ${topic.attempts} ответов</p>
        <div class="progress thin mb-12"><span style="width:${topic.accuracy}%"></span></div>
        <div class="row">
          ${topic.exerciseId ? `<button class="btn btn-sm btn-primary" data-practice="${escapeHtml(topic.exerciseId)}">${icon('pencil-line', 15)} Тренировать</button>` : ''}
          ${topic.topicSlug ? `<a class="btn btn-sm btn-outline" href="/pages/lesson.html?slug=${encodeURIComponent(topic.topicSlug)}">${icon('book-open-text', 15)} Теория</a>` : ''}
        </div>
      </article>
    `).join('')}</div></section>` : `<div class="alert alert-success mt-24">${icon('party-popper', 18)}<div>По текущим данным явных слабых тем нет. Продолжайте курс — рекомендации появятся, если точность начнёт снижаться.</div></div>`}
    ${skills.length ? `<section class="card card-pad mt-24"><div class="card-header"><div><div class="card-title">${icon('radar', 18)} Навыки</div><div class="card-subtitle">Ниже 70% точности</div></div></div><div class="skill-list">${skills.map((skill) => `<div class="skill-row"><div class="skill-row-top"><strong>${escapeHtml(skill.label)}</strong><span>${skill.percent}% · ${skill.total} ответов</span></div><div class="progress thin"><span style="width:${skill.percent}%"></span></div></div>`).join('')}</div></section>` : ''}
    ${data.dueWords?.length ? `<section class="card card-pad mt-24"><div class="card-header"><div><div class="card-title">${icon('languages', 18)} Слова, которые стоит повторить</div></div></div><div class="vocab-chips">${data.dueWords.map((word) => `<span class="vocab-chip"><strong>${escapeHtml(word.word)}</strong> — ${escapeHtml(word.translation)}</span>`).join('')}</div></section>` : ''}
    ${data.nextExercise ? `<section class="card card-pad mt-24"><div class="row-between"><div><div class="card-title">${icon('sparkles', 18)} Следующий шаг</div><p class="text-small text-muted mt-8">${escapeHtml(data.nextExercise.title)} · ${escapeHtml(data.nextExercise.topic?.titleRu || '')}</p></div><button class="btn btn-primary" id="next-exercise">${icon('play', 17)} Начать упражнение</button></div></section>` : ''}
  `;
  refreshIcons();
  content.querySelectorAll('[data-practice]').forEach((button) => button.addEventListener('click', () => openExercise(button.dataset.practice)));
  content.querySelector('#go-review')?.addEventListener('click', () => { location.href = '/pages/vocabulary.html?tab=review'; });
  content.querySelector('#next-exercise')?.addEventListener('click', () => openExercise(data.nextExercise.slug));
}

init().catch((error) => toast(error.message || 'Ошибка загрузки рекомендаций', 'error'));
