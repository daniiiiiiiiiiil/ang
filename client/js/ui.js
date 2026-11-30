export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function icon(name, size = 18, className = '') {
  return `<i data-lucide="${escapeHtml(name)}" style="width:${size}px;height:${size}px" class="${className}"></i>`;
}

export function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

export function toast(message, type = 'info', duration = 4200) {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    document.body.appendChild(root);
  }
  const item = document.createElement('div');
  item.className = `toast ${type}`;
  const iconName = type === 'success' ? 'check-circle-2' : type === 'error' ? 'circle-alert' : 'info';
  item.innerHTML = `${icon(iconName, 18)}<div>${escapeHtml(message)}</div>`;
  root.appendChild(item);
  refreshIcons(item);
  setTimeout(() => {
    item.style.opacity = '0';
    item.style.transform = 'translateY(8px)';
    setTimeout(() => item.remove(), 220);
  }, duration);
}

export function formatDate(value, options = {}) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: options.year ? 'numeric' : undefined,
    ...options,
  }).format(new Date(value));
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function formatMinutes(minutes) {
  const value = Number(minutes) || 0;
  if (value < 60) return `${value} мин`;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return rest ? `${hours} ч ${rest} мин` : `${hours} ч`;
}

export function levelBadge(level) {
  const safe = ['A1', 'A2', 'B1'].includes(level) ? level : 'A1';
  return `<span class="badge badge-${safe.toLowerCase()}">${safe}</span>`;
}

export function progressBar(percent, variant = '') {
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  return `<div class="progress ${variant}" role="progressbar" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="100"><span style="width:${value}%"></span></div>`;
}

export function emptyState(title, text, iconName = 'sparkles', action = '') {
  return `<div class="empty">
    <div class="empty-icon">${icon(iconName, 26)}</div>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(text)}</p>
    ${action ? `<div class="mt-16">${action}</div>` : ''}
  </div>`;
}

export function statCard({ icon: iconName, label, value, tone = '', hint = '' }) {
  return `<div class="card stat-card">
    <div class="stat-icon ${tone}">${icon(iconName, 20)}</div>
    <div class="stat-value">${escapeHtml(value)}</div>
    <div class="stat-label">${escapeHtml(label)}</div>
    ${hint ? `<div class="text-xs text-muted">${escapeHtml(hint)}</div>` : ''}
  </div>`;
}

export function getQuery(name) {
  return new URLSearchParams(location.search).get(name);
}

export function debounce(fn, delay = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

export function setButtonLoading(button, loading, text = 'Подождите...') {
  if (!button) return;
  if (loading) {
    button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner"></span>${escapeHtml(text)}`;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) button.innerHTML = button.dataset.originalHtml;
  }
}

export function renderMarkdown(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const output = [];
  let inList = null;
  let paragraph = [];

  function flushParagraph() {
    if (!paragraph.length) return;
    output.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  }
  function closeList() {
    if (inList) {
      output.push(`</${inList}>`);
      inList = null;
    }
  }
  function inline(text) {
    return escapeHtml(text)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
      .replace(/&lt;br\s*\/?&gt;/gi, '<br>');
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      closeList();
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      closeList();
      const level = heading[1].length;
      output.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    if (/^---+$/.test(line)) {
      flushParagraph();
      closeList();
      output.push('<hr>');
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      closeList();
      output.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
      continue;
    }
    const bullet = line.match(/^[-*]\s+(.*)$/);
    if (bullet) {
      flushParagraph();
      if (inList !== 'ul') {
        closeList();
        output.push('<ul>');
        inList = 'ul';
      }
      output.push(`<li>${inline(bullet[1])}</li>`);
      continue;
    }
    const ordered = line.match(/^\d+[.)]\s+(.*)$/);
    if (ordered) {
      flushParagraph();
      if (inList !== 'ol') {
        closeList();
        output.push('<ol>');
        inList = 'ol';
      }
      output.push(`<li>${inline(ordered[1])}</li>`);
      continue;
    }
    if (inList) {
      closeList();
    }
    paragraph.push(line);
  }
  flushParagraph();
  closeList();
  return output.join('');
}

export function renderTable(table) {
  if (!table || !Array.isArray(table.headers)) return '';
  return `<div class="table-wrap mb-16">
    <table class="table">
      <thead><tr>${table.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead>
      <tbody>${(table.rows || []).map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
  </div>`;
}

export function openModal(html, { wide = false, onMount } = {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(backdrop);
  document.body.style.overflow = 'hidden';
  refreshIcons(backdrop);
  const close = () => {
    backdrop.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) close();
  });
  backdrop.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', close));
  if (onMount) onMount(backdrop, close);
  return { element: backdrop, close };
}

export function confirmDialog(message, { title = 'Подтверждение', confirmText = 'Подтвердить', danger = false } = {}) {
  return new Promise((resolve) => {
    const modal = openModal(`
      <div class="modal-header">
        <div><h3>${escapeHtml(title)}</h3><p class="text-muted text-small mt-8">${escapeHtml(message)}</p></div>
        <button class="btn btn-icon btn-ghost" data-close aria-label="Закрыть">${icon('x', 18)}</button>
      </div>
      <div class="row" style="justify-content:flex-end">
        <button class="btn btn-outline" data-close>Отмена</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-action">${escapeHtml(confirmText)}</button>
      </div>
    `, {
      onMount(element, close) {
        element.querySelector('#confirm-action').addEventListener('click', () => {
          close();
          resolve(true);
        });
        element.addEventListener('click', (event) => {
          if (event.target === element) resolve(false);
        });
      },
    });
    modal.element.querySelectorAll('[data-close]').forEach((button) => {
      button.addEventListener('click', () => resolve(false), { once: true });
    });
  });
}

export function speak(text, { rate = 0.92 } = {}) {
  if (!('speechSynthesis' in window)) {
    toast('Браузер не поддерживает озвучивание', 'error');
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text));
  utterance.lang = 'en-US';
  utterance.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((item) => item.lang === 'en-US') || voices.find((item) => item.lang?.startsWith('en'));
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

export function countWords(text) {
  return (String(text || '').trim().match(/[A-Za-zА-Яа-яЁё0-9'’-]+/g) || []).length;
}

export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

export function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

export function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
