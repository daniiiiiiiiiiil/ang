import { api } from './api.js';
import { mountLayout } from './layout.js';
import { escapeHtml, formatDate, icon, refreshIcons, toast } from './ui.js';

async function init() {
  const { content } = await mountLayout({ active: 'achievements', title: 'Достижения', subtitle: 'Маленькие победы на длинном пути' });
  content.innerHTML = '<div class="skeleton" style="height:400px"></div>';
  try {
    const data = await api.get('/api/achievements');
    content.innerHTML = `
      <div class="page-head">
        <div><h1>Достижения</h1><p>${data.unlockedCount} из ${data.total} открыто. Достижения не заменяют обучение, но помогают замечать прогресс.</p></div>
        <div class="page-actions"><a class="btn btn-outline" href="/pages/statistics.html">${icon('chart-no-axes-combined', 17)} Статистика</a></div>
      </div>
      <div class="achievement-grid">
        ${data.achievements.map((achievement) => `
          <article class="card achievement-card ${achievement.unlocked ? '' : 'locked'}">
            <div class="achievement-icon">${icon(achievement.icon || 'award', 26)}</div>
            <h3>${escapeHtml(achievement.title)}</h3>
            <p>${escapeHtml(achievement.description)}</p>
            <span class="achievement-xp">+${achievement.xpReward} XP</span>
            ${achievement.unlocked ? `<span class="achievement-date">${formatDate(achievement.unlockedAt)}</span>` : `<span class="badge">закрыто</span>`}
          </article>
        `).join('')}
      </div>
    `;
    refreshIcons();
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка загрузки', 'error'));
