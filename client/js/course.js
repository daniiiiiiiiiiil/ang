import { api } from './api.js';
import { mountLayout, pageHead } from './layout.js';
import { escapeHtml, icon, levelBadge, progressBar, refreshIcons, toast } from './ui.js';

function weekCard(week, currentWeek) {
  const completed = week.completed || 0;
  const total = week.total || 0;
  const isCurrent = week.number === currentWeek;
  const primaryLesson = week.lessons[0];
  const test = week.tests?.[0];
  return `<article class="card week-card ${isCurrent ? 'current' : ''}">
    <div class="week-card-top">
      <span class="week-num">Неделя ${week.number}</span>
      ${isCurrent ? '<span class="badge badge-primary">Сейчас</span>' : week.percent === 100 ? '<span class="badge badge-a1">Пройдена</span>' : `<span class="badge">${completed}/${total}</span>`}
    </div>
    <h4>${escapeHtml(week.title)}</h4>
    <p>${escapeHtml(week.goal || '')}</p>
    <div class="week-lessons">
      ${week.lessons.map((lesson) => `<a class="week-lesson ${lesson.progress?.status === 'COMPLETED' ? 'done' : ''}" href="/pages/lesson.html?slug=${encodeURIComponent(lesson.slug)}">
        ${icon(lesson.progress?.status === 'COMPLETED' ? 'circle-check' : 'circle', 13)} ${escapeHtml(lesson.title)}
      </a>`).join('')}
      ${test ? `<button class="week-lesson ${test.passed ? 'done' : ''}" data-test="${escapeHtml(test.slug)}" style="text-align:left">${icon(test.passed ? 'circle-check' : 'clipboard-check', 13)} ${escapeHtml(test.title)}</button>` : ''}
    </div>
    <div class="week-card-foot">
      ${progressBar(week.percent || 0)}
      <button class="btn btn-sm ${isCurrent ? 'btn-soft' : 'btn-ghost'}" data-activate="${week.number}">${isCurrent ? 'Текущая' : 'Выбрать'}</button>
    </div>
  </article>`;
}

async function init() {
  const { content, user } = await mountLayout({ active: 'course', title: 'Программа курса', subtitle: '34 недели от A1 до B1' });
  content.innerHTML = '<div class="skeleton" style="height:400px"></div>';
  let course;
  try {
    const data = await api.get('/api/progress/course');
    course = data.course;
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  if (!course) {
    content.innerHTML = `<div class="empty"><div class="empty-icon">${icon('route', 26)}</div><h3>Курс ещё не опубликован</h3><p>Запустите seed, чтобы загрузить программу.</p></div>`;
    return;
  }

  const currentWeek = user.profile?.currentWeek || 1;
  const levelsHtml = course.levels.map((level) => {
    const modulesHtml = level.modules.map((module) => {
      const weeks = level.weeks.filter((week) => module.weekNumbers.includes(week.number));
      return `<div class="course-module">
        <div class="course-module-head">
          <span class="module-number">${module.number}</span>
          <div><h3>${escapeHtml(module.title)}</h3><span>${escapeHtml(module.goal || '')}</span></div>
        </div>
        <div class="week-grid">${weeks.map((week) => weekCard(week, currentWeek)).join('')}</div>
      </div>`;
    }).join('');
    return `<section class="course-level">
      <div class="course-level-head">
        <div><h2>${levelBadge(level.code)} ${escapeHtml(level.title)}</h2><p>${escapeHtml(level.description || '')}</p></div>
        <div class="text-right"><div class="stat-value">${level.completed}/${level.total}</div><div class="stat-label">уроков пройдено</div></div>
      </div>
      ${modulesHtml}
    </section>`;
  }).join('');

  content.innerHTML = `
    ${pageHead('Программа A1 → B1', 'Последовательность уроков, тестов и аттестаций. Можно вернуться назад или выбрать неделю вперёд — прогресс не потеряется.', `<a class="btn btn-outline" href="/pages/dashboard.html">${icon('layout-dashboard', 17)} Сегодня</a>`)}
    <div class="learn-progress-strip">
      ${course.levels.map((level) => `<span class="chip">${level.code} · ${level.completed}/${level.total}</span>`).join('')}
      <span class="chip">Текущая неделя: ${currentWeek}</span>
    </div>
    ${levelsHtml}
  `;
  refreshIcons();

  content.addEventListener('click', async (event) => {
    const activate = event.target.closest('[data-activate]');
    if (activate) {
      const weekNumber = Number(activate.dataset.activate);
      activate.disabled = true;
      try {
        await api.post('/api/progress/week', { weekNumber });
        toast(`Активная неделя: ${weekNumber}`, 'success');
        location.reload();
      } catch (error) {
        toast(error.message, 'error');
        activate.disabled = false;
      }
      return;
    }
    const testButton = event.target.closest('[data-test]');
    if (testButton) {
      location.href = `/pages/tests.html?id=${encodeURIComponent(testButton.dataset.test)}`;
    }
  });
}

init().catch((error) => toast(error.message || 'Не удалось загрузить программу', 'error'));
