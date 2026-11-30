import { api } from './api.js';
import { mountLayout } from './layout.js';
import { escapeHtml, formatDate, formatMinutes, icon, levelBadge, refreshIcons, statCard, toast } from './ui.js';

function colors() {
  const s = getComputedStyle(document.documentElement);
  return {
    primary: s.getPropertyValue('--primary').trim(),
    accent: s.getPropertyValue('--accent').trim(),
    blue: s.getPropertyValue('--blue').trim(),
    grid: s.getPropertyValue('--border').trim(),
    muted: s.getPropertyValue('--muted').trim(),
  };
}

function renderCharts(data) {
  if (!window.Chart) return;
  const c = colors();
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.color = c.muted;
  const weekly = document.getElementById('stats-weekly');
  if (weekly) {
    new Chart(weekly, {
      type: 'bar',
      data: {
        labels: data.weekly.map((row) => row.label),
        datasets: [
          { label: 'Минуты', data: data.weekly.map((row) => row.minutes), backgroundColor: `${c.primary}cc`, borderRadius: 6, borderSkipped: false },
          { label: 'XP', data: data.weekly.map((row) => row.xp), backgroundColor: `${c.accent}aa`, borderRadius: 6, borderSkipped: false },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true } } },
        scales: { x: { grid: { display: false } }, y: { beginAtZero: true, grid: { color: c.grid } } },
      },
    });
  }
  const skills = document.getElementById('stats-skills');
  if (skills) {
    new Chart(skills, {
      type: 'radar',
      data: {
        labels: data.skills.map((row) => row.label),
        datasets: [{ label: 'Точность, %', data: data.skills.map((row) => row.percent), borderColor: c.primary, backgroundColor: `${c.primary}33`, pointBackgroundColor: c.primary, borderWidth: 2 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { r: { beginAtZero: true, max: 100, ticks: { display: false }, grid: { color: c.grid }, angleLines: { color: c.grid }, pointLabels: { color: c.muted, font: { size: 11 } } } },
      },
    });
  }
  const accuracy = document.getElementById('stats-accuracy');
  if (accuracy) {
    new Chart(accuracy, {
      type: 'doughnut',
      data: { labels: ['Правильно', 'Ошибки'], datasets: [{ data: [data.overview.accuracy, 100 - data.overview.accuracy], backgroundColor: [c.primary, `${c.grid}`], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '72%', plugins: { legend: { display: false } } },
    });
  }
}

async function init() {
  const { content } = await mountLayout({ active: 'statistics', title: 'Статистика', subtitle: 'Реальные результаты обучения' });
  content.innerHTML = '<div class="skeleton" style="height:500px"></div>';
  let data;
  try {
    data = await api.get('/api/statistics');
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
    return;
  }
  const o = data.overview;
  const activityMap = data.activity || [];
  const maxMinutes = Math.max(1, ...activityMap.map((row) => row.minutes));
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Статистика обучения</h1><p>Прогресс по уровням, навыкам и времени. Данные обновляются после каждого упражнения, теста и урока.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/achievements.html">${icon('award', 17)} Достижения</a></div>
    </div>
    <div class="stats-grid">
      ${statCard({ icon: 'flame', label: 'Текущая серия', value: `${o.streak} дн.`, tone: 'accent', hint: `Рекорд: ${o.longestStreak}` })}
      ${statCard({ icon: 'zap', label: 'Опыт', value: `${o.xp} XP`, tone: 'warning', hint: `Уровень ${o.currentLevel}` })}
      ${statCard({ icon: 'clock', label: 'Время обучения', value: formatMinutes(o.totalMinutes), tone: 'blue', hint: 'За последние 90 дней' })}
      ${statCard({ icon: 'target', label: 'Точность', value: `${o.accuracy}%`, hint: `${o.totalExercises} упражнений` })}
      ${statCard({ icon: 'book-open-check', label: 'Уроков завершено', value: o.lessonsCompleted })}
      ${statCard({ icon: 'languages', label: 'Слов изучено', value: o.wordsStudied, hint: `Уверенно: ${o.wordsKnown}` })}
      ${statCard({ icon: 'clipboard-check', label: 'Тестов пройдено', value: o.testsPassed })}
      ${statCard({ icon: 'mic', label: 'Записей речи', value: o.recordings, hint: `${o.writings} письменных работ` })}
    </div>
    <div class="grid-2" style="align-items:start">
      <section class="card card-pad chart-card">
        <div class="card-header"><div><div class="card-title">${icon('chart-no-axes-column', 18)} Динамика по неделям</div><div class="card-subtitle">Минуты и XP</div></div></div>
        <div class="chart-wrap"><canvas id="stats-weekly"></canvas></div>
      </section>
      <section class="card card-pad chart-card">
        <div class="card-header"><div><div class="card-title">${icon('radar', 18)} Навыки</div><div class="card-subtitle">Точность ответов по навыкам</div></div></div>
        <div class="chart-wrap"><canvas id="stats-skills"></canvas></div>
      </section>
      <section class="card card-pad">
        <div class="card-header"><div><div class="card-title">${icon('chart-pie', 18)} Общая точность</div><div class="card-subtitle">${o.totalAnswers} проверенных ответов</div></div></div>
        <div class="row" style="gap:24px">
          <div class="chart-wrap" style="width:160px;height:160px;flex:none"><canvas id="stats-accuracy"></canvas></div>
          <div class="stack-sm grow">
            <div><div class="stat-value">${o.accuracy}%</div><div class="stat-label">правильных ответов</div></div>
            <div class="text-small text-muted">${o.totalExercises} попыток упражнений. Ошибки автоматически попадают в слабые места.</div>
          </div>
        </div>
      </section>
      <section class="card card-pad">
        <div class="card-header"><div><div class="card-title">${icon('layers', 18)} Прогресс по уровням</div></div></div>
        <div class="level-stats">${data.byLevel.map((level) => `<div class="level-stat">${levelBadge(level.level)}<strong>${level.lessons}</strong><span>уроков · ${level.words} слов</span><span style="display:block">${level.knownWords} уверенно</span></div>`).join('')}</div>
      </section>
    </div>
    <section class="card card-pad mt-24">
      <div class="card-header"><div><div class="card-title">${icon('calendar-days', 18)} Карта активности</div><div class="card-subtitle">Последние 90 дней</div></div></div>
      <div class="activity-map">
        ${Array.from({ length: 90 }).map((_, index) => {
          const date = new Date(); date.setDate(date.getDate() - (89 - index));
          const key = date.toISOString().slice(0, 10);
          const row = activityMap.find((item) => item.date === key);
          const level = row ? (row.minutes >= maxMinutes * 0.66 ? 'l3' : row.minutes >= maxMinutes * 0.3 ? 'l2' : 'l1') : '';
          return `<div class="activity-cell ${level}" title="${key}: ${row?.minutes || 0} мин"></div>`;
        }).join('')}
      </div>
    </section>
    <section class="card card-pad mt-24">
      <div class="card-header"><div><div class="card-title">${icon('history', 18)} История тестов</div></div></div>
      <div class="table-wrap"><table class="table history-table">
        <thead><tr><th>Тест</th><th>Уровень</th><th>Результат</th><th>Статус</th><th>Дата</th></tr></thead>
        <tbody>${data.tests.length ? data.tests.map((test) => `<tr><td>${escapeHtml(test.title)}</td><td>${levelBadge(test.level)}</td><td>${test.percent}% (${test.score}/${test.maxScore})</td><td>${test.passed ? '<span class="badge badge-primary">Пройден</span>' : '<span class="badge badge-danger">Не пройден</span>'}</td><td>${formatDate(test.completedAt)}</td></tr>`).join('') : '<tr><td colspan="5" class="text-muted">Пока нет пройденных тестов.</td></tr>'}</tbody>
      </table></div>
    </section>
  `;
  refreshIcons();
  renderCharts(data);
}

init().catch((error) => toast(error.message || 'Ошибка статистики', 'error'));
