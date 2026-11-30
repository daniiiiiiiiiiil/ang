import { api } from './api.js';
import { toast } from './ui.js';

function showError(form, message) {
  const box = form.querySelector('.form-alert');
  if (!box) return;
  box.textContent = message;
  box.classList.add('show');
}

function hideError(form) {
  form.querySelector('.form-alert')?.classList.remove('show');
}

function setupPasswordToggles() {
  document.querySelectorAll('.password-toggle').forEach((button) => {
    button.addEventListener('click', () => {
      const input = button.closest('.password-wrap').querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
      button.innerHTML = `<i data-lucide="${show ? 'eye-off' : 'eye'}" style="width:17px;height:17px"></i>`;
      window.lucide?.createIcons();
    });
  });
}

async function redirectAfterAuth() {
  const next = new URLSearchParams(location.search).get('next');
  try {
    const { user } = await api.get('/api/auth/me');
    if (!user.profile?.onboardingCompleted) {
      location.href = '/onboarding.html';
    } else {
      location.href = next && next.startsWith('/') ? next : '/pages/dashboard.html';
    }
  } catch {
    location.href = '/login.html';
  }
}

const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideError(loginForm);
    const button = loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.dataset.original = button.innerHTML;
    button.innerHTML = '<span class="spinner"></span> Входим...';
    try {
      await api.post('/api/auth/login', {
        email: loginForm.email.value.trim(),
        password: loginForm.password.value,
      });
      toast('Добро пожаловать!', 'success');
      await redirectAfterAuth();
    } catch (error) {
      showError(loginForm, error.message);
      button.disabled = false;
      button.innerHTML = button.dataset.original;
    }
  });
}

const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideError(registerForm);
    const password = registerForm.password.value;
    const confirm = registerForm.confirm.value;
    if (password !== confirm) {
      showError(registerForm, 'Пароли не совпадают');
      return;
    }
    if (!registerForm.terms.checked) {
      showError(registerForm, 'Подтвердите согласие с условиями');
      return;
    }
    const button = registerForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.dataset.original = button.innerHTML;
    button.innerHTML = '<span class="spinner"></span> Создаём аккаунт...';
    try {
      await api.post('/api/auth/register', {
        name: registerForm.name.value.trim(),
        email: registerForm.email.value.trim(),
        password,
      });
      toast('Аккаунт создан. Пройдите диагностику.', 'success');
      location.href = '/onboarding.html';
    } catch (error) {
      showError(registerForm, error.message);
      button.disabled = false;
      button.innerHTML = button.dataset.original;
    }
  });
}

setupPasswordToggles();
window.lucide?.createIcons();
