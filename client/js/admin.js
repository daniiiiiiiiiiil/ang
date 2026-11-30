import { api } from './api.js';
import { mountLayout } from './layout.js';
import { escapeHtml, formatDate, icon, openModal, refreshIcons, statCard, toast } from './ui.js';

const state = {
  tab: 'content',
  resources: [],
  resource: 'vocabulary',
  fields: [],
  items: [],
  total: 0,
  page: 1,
  pages: 1,
  search: '',
  users: [],
  stats: {},
};

function statsHtml() {
  return `<div class="admin-stats">
    ${statCard({ icon: 'users', label: 'Пользователей', value: state.stats.users ?? '—' })}
    ${statCard({ icon: 'book-open-check', label: 'Уроков', value: state.stats.lessons ?? '—', tone: 'blue' })}
    ${statCard({ icon: 'languages', label: 'Слов', value: state.stats.words ?? '—', tone: 'accent' })}
    ${statCard({ icon: 'play-square', label: 'Видео', value: state.stats.videos ?? '—' })}
    ${statCard({ icon: 'pencil-line', label: 'Упражнений', value: state.stats.exercises ?? '—', tone: 'blue' })}
    ${statCard({ icon: 'clipboard-check', label: 'Тестов', value: state.stats.tests ?? '—', tone: 'accent' })}
    ${statCard({ icon: 'activity', label: 'Попыток упражнений', value: state.stats.attempts ?? '—' })}
    ${statCard({ icon: 'pen-line', label: 'Письменных работ', value: state.stats.submissions ?? '—' , tone: 'blue' })}
  </div>`;
}

function rowTitle(item) {
  return item.title || item.titleRu || item.word || item.slug || item.name || item.email || item.id;
}

function contentHtml() {
  const columns = ['slug', 'title', 'word', 'level', 'email', 'role', 'order'];
  return `
    <div class="admin-toolbar">
      <select class="select" id="admin-resource">${state.resources.map((resource) => `<option value="${resource.key}" ${state.resource === resource.key ? 'selected' : ''}>${resource.label}</option>`).join('')}</select>
      <div class="input-group">${icon('search', 17)}<input class="input" id="admin-search" placeholder="Поиск..." value="${escapeHtml(state.search)}"></div>
      <button class="btn btn-primary" id="admin-create">${icon('plus', 16)} Создать</button>
      <a class="btn btn-outline" href="/api/admin/export/${state.resource}">${icon('download', 16)} Экспорт</a>
      <button class="btn btn-outline" id="admin-import">${icon('upload', 16)} Импорт</button>
    </div>
    <div class="table-wrap"><table class="table admin-table">
      <thead><tr><th>Название</th><th>Уровень</th><th>ID</th><th></th></tr></thead>
      <tbody>
        ${state.items.length ? state.items.map((item) => `<tr>
          <td><strong>${escapeHtml(rowTitle(item))}</strong><div class="id">${escapeHtml(item.slug || item.word || '')}</div></td>
          <td>${item.level ? `<span class="badge badge-${item.level.toLowerCase()}">${item.level}</span>` : '—'}</td>
          <td class="id">${escapeHtml(item.id)}</td>
          <td><div class="admin-actions"><button class="btn btn-sm btn-ghost" data-edit="${escapeHtml(item.id)}">${icon('pencil', 14)}</button><button class="btn btn-sm btn-ghost" data-delete="${escapeHtml(item.id)}">${icon('trash-2', 14)}</button></div></td>
        </tr>`).join('') : '<tr><td colspan="4" class="text-muted">Записей нет.</td></tr>'}
      </tbody>
    </table></div>
    <div class="pagination"><button class="btn btn-sm btn-outline" id="admin-prev" ${state.page <= 1 ? 'disabled' : ''}>Назад</button><span>${state.page} / ${state.pages || 1} · всего ${state.total}</span><button class="btn btn-sm btn-outline" id="admin-next" ${state.page >= state.pages ? 'disabled' : ''}>Вперёд</button></div>
  `;
}

function usersHtml() {
  return `<div class="table-wrap"><table class="table admin-table">
    <thead><tr><th>Пользователь</th><th>Уровень</th><th>XP</th><th>Серия</th><th>Роль</th><th>Регистрация</th><th></th></tr></thead>
    <tbody>${state.users.map((user) => `<tr>
      <td><strong>${escapeHtml(user.name)}</strong><div class="id">${escapeHtml(user.email)}</div></td>
      <td>${user.profile?.currentLevel || '—'} · нед. ${user.profile?.currentWeek || '—'}</td>
      <td>${user.xp}</td><td>${user.streak}</td>
      <td><span class="badge ${user.role === 'ADMIN' ? 'badge-accent' : ''}">${user.role}</span></td>
      <td>${formatDate(user.createdAt)}</td>
      <td><button class="btn btn-sm btn-outline" data-role="${user.id}" data-current="${user.role}">${user.role === 'ADMIN' ? 'Сделать USER' : 'Сделать ADMIN'}</button></td>
    </tr>`).join('')}</tbody>
  </table></div>`;
}

function transferHtml() {
  return `<div class="grid-2">
    <section class="card card-pad"><div class="card-title mb-8">${icon('download', 18)} Полный экспорт</div><p class="admin-hint mb-16">Скачайте JSON со всеми типами учебного контента. Используйте для резервной копии или переноса.</p><a class="btn btn-primary" href="/api/admin/export-all">${icon('download', 17)} Скачать всё</a></section>
    <section class="card card-pad"><div class="card-title mb-8">${icon('upload', 18)} Импорт ресурса</div><p class="admin-hint mb-16">Выберите тип контента и JSON-файл с массивом элементов. Записи с существующим id обновятся, новые — создадутся.</p><button class="btn btn-outline" id="admin-import-full">${icon('upload', 17)} Импортировать JSON</button></section>
  </div>`;
}

function render(content) {
  content.innerHTML = `
    <div class="page-head">
      <div><h1>Админ-панель</h1><p>Управление контентом, пользователями и резервными копиями. Все операции идут через защищённый API.</p></div>
      <div class="page-actions"><a class="btn btn-outline" href="/pages/dashboard.html">${icon('arrow-left', 17)} В кабинет</a></div>
    </div>
    ${statsHtml()}
    <div class="tabs mb-20">
      <button class="tab ${state.tab === 'content' ? 'active' : ''}" data-atab="content">Контент</button>
      <button class="tab ${state.tab === 'users' ? 'active' : ''}" data-atab="users">Пользователи</button>
      <button class="tab ${state.tab === 'transfer' ? 'active' : ''}" data-atab="transfer">Импорт / экспорт</button>
    </div>
    <div id="admin-panel">${state.tab === 'content' ? contentHtml() : state.tab === 'users' ? usersHtml() : transferHtml()}</div>
  `;
  refreshIcons();
  bind(content);
}

function bind(content) {
  content.querySelectorAll('[data-atab]').forEach((button) => button.addEventListener('click', () => {
    state.tab = button.dataset.atab;
    render(content);
    if (state.tab === 'users') loadUsers(content);
  }));
  if (state.tab === 'content') {
    const resourceSelect = content.querySelector('#admin-resource');
    resourceSelect?.addEventListener('change', () => {
      state.resource = resourceSelect.value;
      state.page = 1;
      loadContent(content);
    });
    const search = content.querySelector('#admin-search');
    let timer;
    search?.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.search = search.value.trim(); state.page = 1; loadContent(content); }, 300);
    });
    content.querySelector('#admin-prev')?.addEventListener('click', () => { if (state.page > 1) { state.page -= 1; loadContent(content); } });
    content.querySelector('#admin-next')?.addEventListener('click', () => { if (state.page < state.pages) { state.page += 1; loadContent(content); } });
    content.querySelector('#admin-create')?.addEventListener('click', () => openEditor(content));
    content.querySelector('#admin-import')?.addEventListener('click', () => openImport(content));
    content.querySelector('#admin-import-full')?.addEventListener('click', () => openImport(content));
    content.querySelectorAll('[data-edit]').forEach((button) => button.addEventListener('click', () => {
      const item = state.items.find((row) => row.id === button.dataset.edit);
      openEditor(content, item);
    }));
    content.querySelectorAll('[data-delete]').forEach((button) => button.addEventListener('click', async () => {
      if (!confirm('Удалить запись? Действие необратимо.')) return;
      try {
        await api.delete(`/api/admin/content/${state.resource}/${button.dataset.delete}`);
        toast('Запись удалена', 'success');
        await loadContent(content);
      } catch (error) {
        toast(error.message, 'error');
      }
    }));
  }
  if (state.tab === 'users') {
    content.querySelectorAll('[data-role]').forEach((button) => button.addEventListener('click', async () => {
      const role = button.dataset.current === 'ADMIN' ? 'USER' : 'ADMIN';
      if (!confirm(`Изменить роль на ${role}?`)) return;
      try {
        await api.patch(`/api/admin/users/${button.dataset.role}`, { role });
        toast('Роль обновлена', 'success');
        await loadUsers(content);
      } catch (error) {
        toast(error.message, 'error');
      }
    }));
  }
  if (state.tab === 'transfer') {
    content.querySelector('#admin-import-full')?.addEventListener('click', () => openImport(content));
  }
}

function openEditor(content, item = null) {
  const data = item ? { ...item } : {};
  const modal = openModal(`
    <div class="modal-header">
      <div><span class="eyebrow">${item ? 'Редактирование' : 'Создание'}</span><h3>${escapeHtml(state.resources.find((resource) => resource.key === state.resource)?.label || state.resource)}</h3></div>
      <button class="btn btn-icon btn-ghost" data-close>${icon('x', 18)}</button>
    </div>
    <p class="admin-hint mb-12">Поля: ${escapeHtml(state.fields.join(', '))}</p>
    <textarea class="textarea admin-json" id="admin-json">${escapeHtml(JSON.stringify(data, null, 2))}</textarea>
    <div class="row mt-16" style="justify-content:flex-end"><button class="btn btn-outline" data-close>Отмена</button><button class="btn btn-primary" id="admin-save">Сохранить</button></div>
  `, { wide: true });
  modal.element.querySelector('#admin-save').addEventListener('click', async (event) => {
    event.currentTarget.disabled = true;
    try {
      const parsed = JSON.parse(modal.element.querySelector('#admin-json').value);
      if (item) await api.patch(`/api/admin/content/${state.resource}/${item.id}`, parsed);
      else await api.post(`/api/admin/content/${state.resource}`, parsed);
      toast('Сохранено', 'success');
      modal.close();
      await loadContent(content);
    } catch (error) {
      toast(error instanceof SyntaxError ? 'Некорректный JSON' : error.message, 'error');
      event.currentTarget.disabled = false;
    }
  });
}

function openImport(content) {
  const modal = openModal(`
    <div class="modal-header"><div><h3>Импорт JSON</h3><p class="text-muted text-small mt-8">Тип: ${escapeHtml(state.resource)}</p></div><button class="btn btn-icon btn-ghost" data-close>${icon('x', 18)}</button></div>
    <div class="import-drop"><input type="file" id="import-file" accept="application/json"><p class="text-small text-muted mt-12">Файл должен содержать массив или объект { "items": [...] }</p></div>
    <div class="row mt-16" style="justify-content:flex-end"><button class="btn btn-outline" data-close>Отмена</button><button class="btn btn-primary" id="import-run">Импортировать</button></div>
  `);
  modal.element.querySelector('#import-run').addEventListener('click', async (event) => {
    const file = modal.element.querySelector('#import-file').files[0];
    if (!file) return toast('Выберите файл', 'error');
    event.currentTarget.disabled = true;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const items = Array.isArray(parsed) ? parsed : parsed.items;
      if (!Array.isArray(items)) throw new Error('Ожидается массив элементов');
      const result = await api.post(`/api/admin/import/${state.resource}`, { items });
      toast(`Создано: ${result.created}, обновлено: ${result.updated}, ошибок: ${result.errors.length}`, result.errors.length ? 'info' : 'success');
      modal.close();
      await loadContent(content);
    } catch (error) {
      toast(error.message, 'error');
      event.currentTarget.disabled = false;
    }
  });
}

async function loadContent(content) {
  try {
    const params = new URLSearchParams({ page: state.page, limit: 50 });
    if (state.search) params.set('search', state.search);
    const data = await api.get(`/api/admin/content/${state.resource}?${params}`);
    state.items = data.items;
    state.fields = data.fields;
    state.total = data.total;
    state.pages = data.pages;
    render(content);
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadUsers(content) {
  try {
    const data = await api.get('/api/admin/users?limit=100');
    state.users = data.items;
    render(content);
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function init() {
  const { content, user } = await mountLayout({ active: 'admin', title: 'Админ-панель', subtitle: 'Управление платформой' });
  if (user.role !== 'ADMIN') {
    content.innerHTML = `<div class="empty"><div class="empty-icon">${icon('shield-x', 26)}</div><h3>Доступ запрещён</h3><p>Эта страница доступна только администратору.</p></div>`;
    return;
  }
  try {
    const [stats, resources] = await Promise.all([api.get('/api/admin/stats'), api.get('/api/admin/resources')]);
    state.stats = stats;
    state.resources = resources.resources;
    const data = await api.get(`/api/admin/content/${state.resource}?limit=50`);
    state.items = data.items;
    state.fields = data.fields;
    state.total = data.total;
    state.pages = data.pages;
    render(content);
  } catch (error) {
    content.innerHTML = `<div class="alert alert-danger">${escapeHtml(error.message)}</div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка админки', 'error'));
