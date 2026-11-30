import { api } from './api.js';
import { mountLayout, pageHead } from './layout.js';
import { escapeHtml, formatMinutes, getQuery, icon, levelBadge, refreshIcons, statCard, toast } from './ui.js';

const TASK_ICONS = {
  grammar: 'book-open-text',
  practice: 'pencil-line',
  vocabulary: 'languages',
  video: 'play',
  listening: 'headphones',
  speaking: 'mic',
  reading: 'book-open',
  writing: 'pen-line',
  test: 'clipboard-check',
  review: 'rotate-ccw',
  weakspots: 'target',
};
const TASK_TONES = {
  video: 'video',
  vocabulary: 'vocab',
  test: 'test',
  review: 'review',
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return 'Доброй ночи';
  if (hour < 12) return 'Доброе утро';
  if (hour < 18) return 'Добрый день';
  return 'Добрый вечер';
}

function taskRow(task) {
  return `<a class="task-row" href="${escapeHtml(task.url || '/pages/course.html')}">
    <span class="task-icon ${TASK_TONES[task.type] || ''}">${icon(TASK_ICONS[task.type] || 'circle', 19)}</span>
    <span class="task-info"><strong>${escapeHtml(task.title)}</strong><span>${escapeHtml(task.description || '')}</span></span>
    <span class="task-meta"><span class="minutes">${task.minutes ? `${task.minutes} мин` : ''}</span><span class="task-open">${icon('arrow-up-right', 16)}</span></span>
  </a>`;
}

async function init() {
  const { content, user } = await mountLayout({ active: 'dashboard', title: 'Обзор', subtitle: 'Ваш маршрут на сегодня' });
  content.innerHTML = `<div class="stack"><div class="skeleton" style="height:180px"></div><div class="skeleton" style="height:360px"></div></div>`;

  let dashboard;
  let recommendations;
  let statistics;
  try {
    [dashboard, recommendations, statistics] = await Promise.all([
      api.get('/api/progress/dashboard'),
      api.get('/api/statistics/recommendations'),
      api.get('/api/statistics'),
    ]);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }

  const profile = dashboard.profile;
  const stats = dashboard.stats;
  const tasks = dashboard.today.tasks || [];
  const totalMinutes = tasks.reduce((sum, task) => sum + (task.minutes || 0), 0);
  const doneTasks = 0;
  const levelProgress = stats.levelProgress || [];
  const currentLevelPercent = levelProgress.find((level) => level.level === profile.currentLevel)?.percent || 0;
  const activeDays = new Set((statistics.activity || []).map((day) => day.date));
  const today = new Date();
  const weekDays = [];
  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10);
    weekDays.push({ key, label: new Intl.DateTimeFormat('ru-RU', { weekday: 'short' }).format(date), active: activeDays.has(key), today: i === 0 });
  }

  content.innerHTML = `
    <section class="dash-hero">
      <div>
        <span class="eyebrow">${icon('sun-medium', 14)} ${escapeHtml(greeting())}, ${escapeHtml(user.name)}</span>
        <h1>${escapeHtml(dashboard.week?.title || 'Начало курса')}</h1>
        <p>${escapeHtml(dashboard.week?.goal || 'Пройдите диагностику и начните первый учебный день.')} · День ${dashboard.dayOfCourse} курса · неделя ${profile.currentWeek} из 34.</p>
        <div class="dash-hero-actions">
          <a class="btn btn-primary" href="${escapeHtml(dashboard.continueUrl)}">${icon('play', 17)} Продолжить обучение</a>
          <a class="btn btn-outline" href="/pages/course.html">${icon('route', 17)} Вся программа</a>
        </div>
      </div>
      <div class="dash-hero-side">
        <div class="progress-ring dash-ring" style="--value:${stats.totalPercent}"><div><strong>${stats.totalPercent}%</strong><span>курса</span></div></div>
        <span class="level-tag">${levelBadge(profile.currentLevel)} → ${levelBadge(profile.targetLevel)}</span>
      </div>
    </section>

    <div class="dash-grid">
      <div class="dash-main">
        <section class="card card-pad">
          <div class="today-head">
            <div>
              <span class="eyebrow">${escapeHtml(dashboard.today.label)} · ${formatMinutes(totalMinutes)}</span>
              <h2>Сегодняшний план</h2>
              <p>${tasks.length} задач · выполнено ${doneTasks} · ${escapeHtml(dashboard.week?.stage || '')}</p>
            </div>
            <a class="btn btn-sm btn-outline" href="/pages/course.html">${icon('calendar-days', 15)} Календарь</a>
          </div>
          ${tasks.length ? `<div class="task-list">${tasks.map(taskRow).join('')}</div>` : `<div class="empty"><div class="empty-icon">${icon('calendar-plus', 26)}</div><h3>На сегодня задач нет</h3><p>Откройте программу и выберите учебную неделю.</p></div>`}
        </section>

        <section class="card card-pad">
          <div class="card-header">
            <div><div class="card-title">${icon('chart-no-axes-column', 18)} Активность за 8 недель</div><div class="card-subtitle">Минуты обучения по неделям</div></div>
            <a class="link-arrow" href="/pages/statistics.html">Статистика ${icon('arrow-right', 15)}</a>
          </div>
          <div class="week-chart-wrap"><canvas id="week-chart" aria-label="График учебных минут"></canvas></div>
        </section>

        <section class="card card-pad">
          <div class="card-header">
            <div><div class="card-title">${icon('target', 18)} Что стоит подтянуть</div><div class="card-subtitle">На основе ваших реальных ответов</div></div>
            <a class="link-arrow" href="/pages/weak-spots.html">Все слабые места ${icon('arrow-right', 15)}</a>
          </div>
          ${recommendations.weakTopics?.length || recommendations.weakSkills?.length ? `
            <div class="weak-list">
              ${(recommendations.weakTopics || []).slice(0, 4).map((topic) => `
                <div class="weak-row">
                  <div class="weak-row-top"><strong>${escapeHtml(topic.title)}</strong><span>${topic.accuracy}%</span></div>
                  <div class="progress thin"><span style="width:${topic.accuracy}%"></span></div>
                </div>
              `).join('')}
              ${(recommendations.weakSkills || []).slice(0, 2).map((skill) => `
                <div class="weak-row">
                  <div class="weak-row-top"><strong>${escapeHtml(skill.label)}</strong><span>${skill.percent}%</span></div>
                  <div class="progress thin accent"><span style="width:${skill.percent}%"></span></div>
                </div>
              `).join('')}
            </div>
          ` : `<div class="alert alert-info">${icon('lightbulb', 18)}<div>Пока недостаточно данных. Выполните несколько упражнений — система начнёт находить закономерности.</div></div>`}
        </section>
      </div>

      <aside class="dash-side">
        <section class="card card-pad due-card">
          <span class="eyebrow">${icon('languages', 14)} Интервальное повторение</span>
          <div class="due-number">${stats.dueWords}</div>
          <p class="text-small text-muted">слов ждут повторения сегодня. Это самый быстрый способ не забыть лексику.</p>
          <div class="row-between mt-16">
            <span class="text-xs text-muted">Изучено: ${stats.wordsStudied} · известно: ${stats.wordsKnown}</span>
          </div>
          <a class="btn btn-primary btn-block mt-16" href="/pages/vocabulary.html?tab=review">${icon('rotate-ccw', 17)} Повторить слова</a>
        </section>

        <section class="card card-pad">
          <div class="card-header"><div><div class="card-title">${icon('flame', 18)} Серия и XP</div><div class="card-subtitle">Регулярность важнее рекордов</div></div></div>
          <div class="row" style="gap:26px">
            <div><div class="stat-value">${user.streak || 0}</div><div class="stat-label">дней подряд</div></div>
            <div><div class="stat-value">${user.xp || 0}</div><div class="stat-label">XP всего</div></div>
          </div>
          <div class="streak-strip">
            ${weekDays.map((day) => `<div class="streak-day"><div class="streak-dot ${day.active ? 'active' : ''} ${day.today ? 'today' : ''}">${day.active ? icon('check', 14) : ''}</div>${day.label}</div>`).join('')}
          </div>
        </section>

        <section class="card card-pad">
          <div class="card-header"><div><div class="card-title">${icon('clipboard-check', 18)} Ближайший тест</div><div class="card-subtitle">${escapeHtml(dashboard.week?.title || '')}</div></div></div>
          ${dashboard.nextTest ? `
            <p class="text-small mb-12"><strong>${escapeHtml(dashboard.nextTest.title)}</strong></p>
            <div class="row-between text-xs text-muted mb-12"><span>${dashboard.nextTest.passed ? 'Уже пройден' : 'Ещё не пройден'}</span><span>${dashboard.nextTest.bestScore ?? '—'} баллов</span></div>
            <a class="btn btn-outline btn-block" href="/pages/tests.html?id=${encodeURIComponent(dashboard.nextTest.slug)}">${dashboard.nextTest.passed ? 'Пройти заново' : 'Открыть тест'}</a>
          ` : `<p class="text-small text-muted">В этой неделе нет теста. Продолжайте уроки.</p>`}
        </section>

        <section class="card card-pad">
          <div class="card-header"><div><div class="card-title">${icon('route', 18)} Уровни</div><div class="card-subtitle">Прогресс по этапам</div></div></div>
          <div class="stack-sm">
            ${levelProgress.map((level) => `<div class="weak-row"><div class="weak-row-top"><span>${levelBadge(level.level)} ${level.completed}/${level.total} уроков</span><span>${level.percent}%</span></div>${`<div class="progress thin ${level.level === 'A1' ? '' : level.level === 'A2' ? 'blue' : 'accent'}"><span style="width:${level.percent}%"></span></div>`}</div>`).join('')}
          </div>
        </section>

        <section class="card card-pad">
          <div class="row-between">
            <div><div class="stat-value">${stats.weeklyMinutes}</div><div class="stat-label">минут за 7 дней</div></div>
            <div class="text-right"><div class="stat-value">${stats.weeklyXp}</div><div class="stat-label">XP за неделю</div></div>
          </div>
        </section>
      </aside>
    </div>
  `;
  refreshIcons();
  renderChart(statistics.weekly || []);
}

function renderChart(weekly) {
  const canvas = document.getElementById('week-chart');
  if (!canvas || !window.Chart) return;
  const styles = getComputedStyle(document.documentElement);
  const primary = styles.getPropertyValue('--primary').trim();
  const grid = styles.getPropertyValue('--border').trim();
  const muted = styles.getPropertyValue('--muted').trim();
  new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels: weekly.map((item) => item.label),
      datasets: [{
        label: 'Минуты',
        data: weekly.map((item) => item.minutes),
        backgroundColor: weekly.map((_, index) => index === weekly.length - 1 ? primary : `${primary}55`),
        borderRadius: 7,
        borderSkipped: false,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { displayColors: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: muted, font: { size: 10 } } },
        y: { beginAtZero: true, grid: { color: grid }, ticks: { color: muted, font: { size: 10 }, maxTicksLimit: 5 } },
      },
    },
  });
}

init().catch((error) => {
  console.error(error);
  toast(error.message || 'Не удалось загрузить обзор', 'error');
});
