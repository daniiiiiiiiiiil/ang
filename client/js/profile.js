import { api } from './api.js';
import { getMe, mountLayout, setCachedUser } from './layout.js';
import { escapeHtml, formatDate, icon, levelBadge, refreshIcons, toast } from './ui.js';

const TIMEZONES = ['Europe/Moscow', 'Europe/Kaliningrad', 'Europe/Samara', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok', 'Europe/London', 'Europe/Berlin', 'Asia/Almaty', 'Asia/Tbilisi', 'Asia/Dubai', 'America/New_York'];

async function init() {
  const { content, user } = await mountLayout({ active: 'profile', title: 'Профиль', subtitle: 'Настройки обучения и аккаунта' });
  const profile = user.profile || {};
  const plan = profile.studyPlan || {};
  content.innerHTML = `
    <div class="profile-grid">
      <aside class="stack">
        <section class="card profile-card">
          <span class="avatar avatar-lg">${escapeHtml(user.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase())}</span>
          <h2>${escapeHtml(user.name)}</h2>
          <p>${escapeHtml(user.email)}</p>
          <div class="row" style="justify-content:center;margin-top:12px">${levelBadge(profile.currentLevel || 'A1')}<span class="badge">→ ${profile.targetLevel || 'B1'}</span></div>
          <div class="profile-meta">
            <div class="profile-meta-row"><span>Неделя</span><strong>${profile.currentWeek || 1} / 34</strong></div>
            <div class="profile-meta-row"><span>Начало курса</span><strong>${formatDate(profile.startDate)}</strong></div>
            <div class="profile-meta-row"><span>Диагностика</span><strong>${profile.diagnosticScore != null ? `${profile.diagnosticScore}/${profile.diagnosticMax}` : 'не пройдена'}</strong></div>
            <div class="profile-meta-row"><span>XP</span><strong>${user.xp || 0}</strong></div>
            <div class="profile-meta-row"><span>Серия</span><strong>${user.streak || 0} дн.</strong></div>
          </div>
          ${user.role === 'ADMIN' ? `<a class="btn btn-outline btn-block mt-16" href="/pages/admin.html">${icon('shield-check', 17)} Админ-панель</a>` : ''}
          <button class="btn btn-ghost btn-block mt-8" id="logout">${icon('log-out', 17)} Выйти</button>
        </section>
        <section class="card card-pad">
          <div class="card-title mb-12">${icon('route', 18)} Учебный план</div>
          <div class="stack-sm text-small">
            <div class="row-between"><span class="text-muted">Стартовая неделя</span><strong>${plan.recommendedWeek || 1}</strong></div>
            <div class="row-between"><span class="text-muted">Длительность</span><strong>${plan.totalWeeks || 34} недель</strong></div>
            <div class="row-between"><span class="text-muted">Темп</span><strong>${profile.daysPerWeek || 5} дн/нед</strong></div>
            <div class="row-between"><span class="text-muted">В день</span><strong>${profile.minutesPerDay || 90} мин</strong></div>
          </div>
          ${(plan.focusAreas || []).length ? `<div class="mt-16"><div class="text-xs text-muted mb-8">Фокус диагностики</div><div class="vocab-chips">${plan.focusAreas.slice(0, 4).map((topic) => `<span class="vocab-chip">${escapeHtml(topic.titleRu || topic.title)}</span>`).join('')}</div></div>` : ''}
        </section>
      </aside>
      <div class="stack">
        <section class="card profile-section">
          <h3>Личные настройки</h3>
          <p>Измените имя, темп и часовой пояс. Часовой пояс влияет на серию и расписание.</p>
          <form id="profile-form" class="settings-grid">
            <div class="field"><label for="name">Имя</label><input class="input" id="name" name="name" value="${escapeHtml(user.name)}" required minlength="2"></div>
            <div class="field"><label for="timezone">Часовой пояс</label><select class="select" id="timezone" name="timezone">${TIMEZONES.map((zone) => `<option value="${zone}" ${profile.timezone === zone ? 'selected' : ''}>${zone}</option>`).join('')}</select></div>
            <div class="field"><label for="days">Дней в неделю</label><select class="select" id="days" name="days">${[3, 4, 5, 6, 7].map((value) => `<option value="${value}" ${Number(profile.daysPerWeek) === value ? 'selected' : ''}>${value} дней</option>`).join('')}</select></div>
            <div class="field"><label for="minutes">Минут в день</label><select class="select" id="minutes" name="minutes">${[30, 45, 60, 90, 120, 150, 180, 240].map((value) => `<option value="${value}" ${Number(profile.minutesPerDay) === value ? 'selected' : ''}>${value} минут</option>`).join('')}</select></div>
            <div class="field" style="grid-column:1/-1"><button class="btn btn-primary" type="submit">${icon('save', 17)} Сохранить настройки</button></div>
          </form>
        </section>
        <section class="card profile-section">
          <h3>Безопасность</h3>
          <p>Пароль хранится в виде bcrypt-хеша. После смены пароля текущая сессия останется активной.</p>
          <form id="password-form" class="settings-grid">
            <div class="field"><label for="current-password">Текущий пароль</label><input class="input" id="current-password" type="password" autocomplete="current-password" required></div>
            <div class="field"><label for="new-password">Новый пароль</label><input class="input" id="new-password" type="password" autocomplete="new-password" minlength="8" required><span class="field-hint">Минимум 8 символов, буква и цифра.</span></div>
            <div class="field" style="grid-column:1/-1"><button class="btn btn-outline" type="submit">${icon('key-round', 17)} Сменить пароль</button></div>
          </form>
        </section>
        <section class="card profile-section">
          <h3>О платформе</h3>
          <p>English Path — персональная учебная платформа. Все материалы хранятся в PostgreSQL, прогресс привязан к вашему аккаунту.</p>
          <div class="row row-wrap">
            <a class="btn btn-sm btn-outline" href="/pages/course.html">${icon('route', 15)} Программа</a>
            <a class="btn btn-sm btn-outline" href="/pages/achievements.html">${icon('award', 15)} Достижения</a>
            <a class="btn btn-sm btn-outline" href="/pages/statistics.html">${icon('chart-no-axes-combined', 15)} Статистика</a>
          </div>
        </section>
      </div>
    </div>
  `;
  refreshIcons();

  content.querySelector('#profile-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const data = await api.patch('/api/auth/profile', {
        name: form.name.value.trim(),
        timezone: form.timezone.value,
        daysPerWeek: Number(form.days.value),
        minutesPerDay: Number(form.minutes.value),
      });
      setCachedUser(data.user);
      toast('Настройки сохранены', 'success');
      location.reload();
    } catch (error) {
      toast(error.message, 'error');
      button.disabled = false;
    }
  });

  content.querySelector('#password-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      await api.post('/api/auth/password', {
        currentPassword: form.querySelector('#current-password').value,
        newPassword: form.querySelector('#new-password').value,
      });
      form.reset();
      toast('Пароль изменён', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  content.querySelector('#logout').addEventListener('click', async () => {
    try { await api.post('/api/auth/logout'); } catch {}
    location.href = '/login.html';
  });
}

init().catch((error) => toast(error.message || 'Ошибка профиля', 'error'));
