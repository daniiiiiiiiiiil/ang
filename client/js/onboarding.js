import { api } from './api.js';
import { mountQuiz } from './quiz.js';
import { escapeHtml, icon, refreshIcons, toast } from './ui.js';

let test = null;
let quiz = null;

function intro() {
  const root = document.getElementById('onboarding-root');
  root.innerHTML = `
    <div class="onboarding-intro">
      <div class="onboarding-copy">
        <span class="eyebrow">${icon('compass', 14)} Диагностика A1</span>
        <h1>Сначала поймём,<br><em>где ваши пробелы</em></h1>
        <p>30 заданий по грамматике и лексике уровня A1. Это не экзамен: результат нужен, чтобы выбрать стартовую неделю и слабые темы для дополнительной практики.</p>
        <div class="onboarding-features">
          <div class="onboarding-feature">${icon('check-circle-2', 17)}<span>25 минут, без таймера на каждый вопрос</span></div>
          <div class="onboarding-feature">${icon('check-circle-2', 17)}<span>Ответы проверяются на сервере, результат сохраняется</span></div>
          <div class="onboarding-feature">${icon('check-circle-2', 17)}<span>После теста вы сразу увидите персональный маршрут</span></div>
        </div>
      </div>
      <div class="onboarding-card">
        <h2>Настроим обучение</h2>
        <p>Эти параметры можно изменить позже в профиле.</p>
        <div class="onboarding-settings">
          <label for="minutes">Сколько минут в день вы готовы заниматься?</label>
          <select class="select" id="minutes">
            <option value="60">60 минут — минимум</option>
            <option value="90" selected>90 минут — рекомендовано</option>
            <option value="120">120 минут — интенсив</option>
            <option value="150">150 минут — максимум</option>
          </select>
          <label for="days">Сколько учебных дней в неделю?</label>
          <select class="select" id="days">
            <option value="5" selected>5 дней + выходные на повторение</option>
            <option value="6">6 дней</option>
            <option value="7">7 дней</option>
            <option value="3">3 дня — медленный темп</option>
          </select>
        </div>
        <div class="diagnostic-points">
          <div class="diagnostic-point"><span>Вопросов</span><strong>30</strong></div>
          <div class="diagnostic-point"><span>Время</span><strong>около 25 минут</strong></div>
          <div class="diagnostic-point"><span>Что проверяем</span><strong>грамматика + лексика</strong></div>
        </div>
        <button class="btn btn-primary btn-lg btn-block" id="start-diagnostic">Начать диагностику ${icon('arrow-right', 18)}</button>
        <p class="text-xs text-muted text-center mt-12">Уже проходили? Повторная диагностика обновит стартовую неделю.</p>
      </div>
    </div>
  `;
  refreshIcons();
  document.getElementById('start-diagnostic').addEventListener('click', startDiagnostic);
}

async function startDiagnostic() {
  const button = document.getElementById('start-diagnostic');
  button.disabled = true;
  button.innerHTML = '<span class="spinner"></span> Готовим вопросы...';
  try {
    const data = await api.get('/api/tests/diagnostic');
    test = data.test;
    const settings = {
      minutesPerDay: Number(document.getElementById('minutes')?.value || 90),
      daysPerWeek: Number(document.getElementById('days')?.value || 5),
    };
    await api.patch('/api/auth/profile', settings);
    document.getElementById('onboarding-root').innerHTML = `
      <div class="onboarding-body">
        <div class="page-head">
          <div><span class="eyebrow">${icon('stethoscope', 14)} Диагностика A1</span><h1>Покажите текущий уровень</h1><p>Отвечайте честно. Если не знаете — выберите наиболее вероятный вариант: это поможет точнее построить план.</p></div>
        </div>
        <div id="diagnostic-quiz"></div>
      </div>
    `;
    refreshIcons();
    quiz = mountQuiz(document.getElementById('diagnostic-quiz'), {
      questions: test.questions,
      submitLabel: 'Завершить диагностику',
      examMode: true,
      timeLimitMin: test.timeLimitMin,
      submit: (answers, meta) => api.post(`/api/tests/${encodeURIComponent(test.id)}/submit`, { answers, durationSec: meta.durationSec }),
      onResult: showPlan,
    });
  } catch (error) {
    toast(error.message, 'error');
    button.disabled = false;
    button.innerHTML = `Начать диагностику ${icon('arrow-right', 18)}`;
  }
}

function showPlan(result) {
  const plan = result.diagnostics;
  const root = document.querySelector('.quiz-result');
  if (!root) return;
  const topics = (plan?.topics || []).slice(0, 5);
  const skills = (plan?.skills || []).sort((a, b) => a.accuracy - b.accuracy).slice(0, 3);
  const extra = document.createElement('div');
  extra.className = 'onboarding-result-extra';
  extra.innerHTML = `
    <div class="card card-pad">
      <div class="card-header"><div><div class="card-title">${icon('route', 18)} Ваш стартовый маршрут</div><div class="card-subtitle">Сформирован по результатам диагностики</div></div></div>
      <div class="plan-strip">
        <div class="plan-item"><strong>Неделя ${plan?.startWeek || 1}</strong><span>стартовая точка</span></div>
        <div class="plan-item"><strong>${plan?.scorePercent ?? 0}%</strong><span>результат диагностики</span></div>
        <div class="plan-item"><strong>${topics.length || '—'}</strong><span>тем в фокусе</span></div>
      </div>
      ${topics.length ? `<div class="diagnostic-grid">
        <div class="diag-card"><h4>Темы, которые стоит подтянуть</h4>${topics.map((topic) => `<div class="diag-row"><span>${escapeHtml(topic.titleRu || topic.title)}</span><strong>${topic.accuracy}%</strong></div>`).join('')}</div>
        <div class="diag-card"><h4>Навыки</h4>${skills.map((skill) => `<div class="diag-row"><span>${escapeHtml(skill.skill)}</span><strong>${skill.accuracy}%</strong></div>`).join('')}</div>
      </div>` : '<div class="alert alert-success mt-16">Отличный результат! Начните с повторения и двигайтесь по программе.</div>'}
      <p class="text-small text-muted mt-16">Стартовая неделя и слабые темы сохранены в профиле. Dashboard уже готов к первому учебному дню.</p>
      <a class="btn btn-primary btn-lg btn-block mt-16" href="/pages/dashboard.html">${icon('play', 18)} Начать обучение</a>
    </div>
  `;
  root.appendChild(extra);
  const hero = root.querySelector('.result-hero');
  if (hero) hero.after(extra);
  refreshIcons();
}

async function init() {
  try {
    const { user } = await api.get('/api/auth/me');
    if (user.profile?.onboardingCompleted) {
      const banner = document.createElement('div');
      banner.className = 'alert alert-info';
      banner.innerHTML = `${icon('info', 18)}<div>Вы уже прошли диагностику. Повторное прохождение обновит стартовую неделю.</div>`;
      document.getElementById('onboarding-root').before(banner);
    }
  } catch {
    location.href = '/login.html';
    return;
  }
  intro();
  refreshIcons();
}

init();
