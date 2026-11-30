import { api } from './api.js';

const themeButton = document.getElementById('landing-theme');
if (themeButton) {
  themeButton.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    themeButton.innerHTML = `<i data-lucide="${next === 'dark' ? 'sun' : 'moon'}" style="width:17px;height:17px"></i>`;
    window.lucide?.createIcons();
  });
  themeButton.innerHTML = `<i data-lucide="${document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'}" style="width:17px;height:17px"></i>`;
}

api.get('/api/auth/me').then(({ user }) => {
  document.querySelectorAll('[data-auth="login"]').forEach((node) => {
    node.textContent = 'Мой кабинет';
    node.href = user.profile?.onboardingCompleted ? '/pages/dashboard.html' : '/onboarding.html';
  });
  document.querySelectorAll('[data-auth="register"]').forEach((node) => {
    node.textContent = 'Продолжить';
    node.href = '/pages/dashboard.html';
  });
}).catch(() => {});

window.lucide?.createIcons();
