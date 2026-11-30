import { escapeHtml, icon, refreshIcons, setButtonLoading, toast } from './ui.js';

function normOption(option) {
  if (option && typeof option === 'object') {
    return { value: String(option.value ?? option.label), label: String(option.label ?? option.value) };
  }
  return { value: String(option), label: String(option) };
}

function formatAnswer(value) {
  if (Array.isArray(value)) return value.join(' ');
  if (value && typeof value === 'object') return Object.entries(value).map(([key, item]) => `${key} → ${item}`).join('; ');
  return String(value ?? '—');
}

function isTextType(type) {
  return ['FILL_BLANKS', 'TRANSLATION', 'ERROR_CORRECTION', 'SHORT_ANSWER', 'DIALOGUE', 'LISTENING', 'READING'].includes(type);
}

function isChoiceType(type) {
  return ['MULTIPLE_CHOICE', 'CHOOSE_FORM', 'TRUE_FALSE'].includes(type);
}

function isOrderType(type) {
  return ['WORD_ORDER', 'SENTENCE_BUILDING'].includes(type);
}

export function mountQuiz(container, {
  questions,
  submit,
  submitLabel = 'Проверить ответы',
  examMode = false,
  timeLimitMin = 0,
  onResult = null,
  resultExtra = '',
}) {
  const state = {
    index: 0,
    answers: {},
    orderSelections: {},
    startedAt: {},
    responseTimes: {},
    submitted: false,
    result: null,
    timer: null,
    remaining: timeLimitMin ? timeLimitMin * 60 : 0,
  };

  function recordTime(index) {
    if (state.startedAt[index]) {
      state.responseTimes[index] = (state.responseTimes[index] || 0) + (Date.now() - state.startedAt[index]);
    }
    state.startedAt[index] = Date.now();
  }

  function current() {
    return questions[state.index];
  }

  function answeredCount() {
    return questions.filter((question) => {
      const answer = state.answers[question.id];
      return Array.isArray(answer) ? answer.length > 0 : answer !== undefined && answer !== '';
    }).length;
  }

  function setAnswer(value) {
    state.answers[current().id] = value;
    render();
  }

  function render() {
    if (state.submitted) {
      renderResult();
      return;
    }
    const question = current();
    recordTime(state.index);
    const answer = state.answers[question.id];
    const percent = Math.round((answeredCount() / questions.length) * 100);
    const timerHtml = examMode && timeLimitMin
      ? `<span class="quiz-timer" id="quiz-timer">${icon('timer', 16)} ${formatTimer(state.remaining)}</span>`
      : '';

    container.innerHTML = `
      <div class="quiz-shell">
        <div class="quiz-top">
          <div class="quiz-progress-info">
            <span class="eyebrow">${examMode ? 'Тест' : 'Практика'}</span>
            <strong>Вопрос ${state.index + 1} из ${questions.length}</strong>
            <span class="text-muted text-small">Отвечено: ${answeredCount()}</span>
          </div>
          ${timerHtml}
        </div>
        <div class="progress thin mb-24"><span style="width:${percent}%"></span></div>

        <div class="card quiz-card" id="quiz-card">
          <div class="quiz-meta">
            <span class="badge">${escapeHtml(question.type.replaceAll('_', ' '))}</span>
            <span class="text-xs text-muted">${question.points || 1} балл</span>
          </div>
          <div class="quiz-prompt">${escapeHtml(question.prompt).replaceAll('\n', '<br>')}</div>
          ${question.promptRu ? `<p class="quiz-prompt-ru">${escapeHtml(question.promptRu)}</p>` : ''}
          ${question.audioUrl ? `<audio class="audio-player mt-16" controls src="${escapeHtml(question.audioUrl)}"></audio>` : ''}
          <div class="quiz-body" id="quiz-body"></div>
        </div>

        <div class="quiz-nav">
          <button class="btn btn-outline" id="quiz-prev" ${state.index === 0 ? 'disabled' : ''}>${icon('arrow-left', 17)} Назад</button>
          <button class="btn btn-ghost btn-sm" id="quiz-clear">Очистить ответ</button>
          ${state.index === questions.length - 1
            ? `<button class="btn btn-primary" id="quiz-submit">${icon('check', 17)} ${escapeHtml(submitLabel)}</button>`
            : `<button class="btn btn-primary" id="quiz-next">Далее ${icon('arrow-right', 17)}</button>`}
        </div>
      </div>
    `;

    renderBody(question, answer);
    bind();
    refreshIcons();
    if (examMode && timeLimitMin) updateTimerDisplay();
  }

  function renderBody(question, answer) {
    const body = container.querySelector('#quiz-body');
    if (!body) return;

    if (isChoiceType(question.type)) {
      const options = (question.options || []).map(normOption);
      body.innerHTML = `<div class="choice-list">${options.map((option) => `
        <button type="button" class="choice-item ${String(answer) === option.value ? 'selected' : ''}" data-value="${escapeHtml(option.value)}">
          <span class="choice-dot"></span><span>${escapeHtml(option.label)}</span>
        </button>
      `).join('')}</div>`;
      body.querySelectorAll('.choice-item').forEach((button) => {
        button.addEventListener('click', () => setAnswer(button.dataset.value));
      });
      return;
    }

    if (isOrderType(question.type)) {
      const tokens = (question.options || []).map(String);
      const selected = state.orderSelections[question.id] || [];
      const available = tokens.map((text, index) => ({ text, index })).filter((item) => !selected.includes(item.index));
      body.innerHTML = `
        <div class="word-order-area">
          <div class="word-order-label">Ваше предложение</div>
          <div class="word-order-line" id="order-selected">
            ${selected.length ? selected.map((index) => `<button type="button" class="token selected-token" data-remove="${index}">${escapeHtml(tokens[index])}</button>`).join('') : '<span class="text-muted text-small">Нажимайте на слова ниже</span>'}
          </div>
          <div class="word-order-label mt-16">Слова</div>
          <div class="word-order-pool" id="order-pool">
            ${available.map((item) => `<button type="button" class="token" data-add="${item.index}">${escapeHtml(item.text)}</button>`).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-add]').forEach((button) => {
        button.addEventListener('click', () => {
          const index = Number(button.dataset.add);
          const next = [...(state.orderSelections[question.id] || []), index];
          state.orderSelections[question.id] = next;
          state.answers[question.id] = next.map((item) => tokens[item]);
          render();
        });
      });
      body.querySelectorAll('[data-remove]').forEach((button) => {
        button.addEventListener('click', () => {
          const index = Number(button.dataset.remove);
          const next = (state.orderSelections[question.id] || []).filter((item) => item !== index);
          state.orderSelections[question.id] = next;
          state.answers[question.id] = next.map((item) => tokens[item]);
          render();
        });
      });
      return;
    }

    if (question.type === 'MATCHING') {
      const pairs = question.pairs || [];
      const options = [...new Set(pairs.map((pair) => pair.right))];
      const currentValue = answer && typeof answer === 'object' ? answer : {};
      body.innerHTML = `<div class="matching-list">${pairs.map((pair) => `
        <div class="matching-row">
          <span>${escapeHtml(pair.left)}</span>
          <select class="select" data-left="${escapeHtml(pair.left)}">
            <option value="">Выберите</option>
            ${options.map((option) => `<option value="${escapeHtml(option)}" ${currentValue[pair.left] === option ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}
          </select>
        </div>
      `).join('')}</div>`;
      body.querySelectorAll('select[data-left]').forEach((select) => {
        select.addEventListener('change', () => {
          const next = { ...(state.answers[question.id] || {}) };
          if (select.value) next[select.dataset.left] = select.value;
          else delete next[select.dataset.left];
          state.answers[question.id] = next;
        });
      });
      return;
    }

    const isLong = ['TRANSLATION', 'ERROR_CORRECTION', 'DIALOGUE', 'SHORT_ANSWER'].includes(question.type);
    body.innerHTML = isLong
      ? `<textarea class="textarea" id="text-answer" rows="3" placeholder="Впишите ответ...">${escapeHtml(answer || '')}</textarea>
         <p class="field-hint">Регистр и финальная точка не учитываются. Проверяется порядок слов и форма.</p>`
      : `<input class="input" id="text-answer" value="${escapeHtml(answer || '')}" placeholder="Впишите слово или фразу..." autocomplete="off" />
         <p class="field-hint">Можно писать без финальной точки.</p>`;
    const input = body.querySelector('#text-answer');
    input.addEventListener('input', () => {
      state.answers[question.id] = input.value;
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !isLong) {
        event.preventDefault();
        if (state.index < questions.length - 1) goNext();
        else submitQuiz();
      }
    });
    if (!answer) setTimeout(() => input.focus(), 30);
  }

  function bind() {
    container.querySelector('#quiz-prev')?.addEventListener('click', () => {
      if (state.index > 0) {
        recordTime(state.index);
        state.index -= 1;
        render();
      }
    });
    container.querySelector('#quiz-next')?.addEventListener('click', () => {
      recordTime(state.index);
      if (state.index < questions.length - 1) {
        state.index += 1;
        render();
      }
    });
    container.querySelector('#quiz-clear')?.addEventListener('click', () => {
      delete state.answers[current().id];
      delete state.orderSelections[current().id];
      render();
    });
    container.querySelector('#quiz-submit')?.addEventListener('click', submitQuiz);
  }

  function goNext() {
    recordTime(state.index);
    if (state.index < questions.length - 1) {
      state.index += 1;
      render();
    }
  }

  async function submitQuiz() {
    if (state.submitted) return;
    recordTime(state.index);
    const unanswered = questions.length - answeredCount();
    if (unanswered > 0 && examMode) {
      const proceed = window.confirm(`Без ответа осталось вопросов: ${unanswered}. Завершить тест?`);
      if (!proceed) return;
    }
    const submitButton = container.querySelector('#quiz-submit');
    setButtonLoading(submitButton, true);
    try {
      const result = await submit(state.answers, {
        responseTimes: state.responseTimes,
        durationSec: Math.round((Date.now() - (state.globalStarted || Date.now())) / 1000),
      });
      state.submitted = true;
      state.result = result;
      if (state.timer) clearInterval(state.timer);
      renderResult();
      if (onResult) onResult(result);
    } catch (error) {
      setButtonLoading(submitButton, false);
      toast(error.message, 'error');
    }
  }

  function renderResult() {
    const result = state.result;
    const attempt = result.attempt || {};
    const percent = attempt.percent ?? Math.round(((attempt.score || 0) / Math.max(1, attempt.maxScore || 1)) * 100);
    const passed = attempt.passed;
    const diagnostic = Boolean(attempt.diagnostic);
    const feedback = result.feedback || [];
    const correctCount = feedback.filter((item) => item.correct).length;
    container.innerHTML = `
      <div class="quiz-result">
        <div class="card result-hero">
          <div class="result-score ${percent >= 70 ? 'good' : percent >= 50 ? 'mid' : 'low'}">
            <span>${percent}%</span>
            <small>${attempt.score ?? correctCount} / ${attempt.maxScore ?? feedback.length}</small>
          </div>
          <div>
            <span class="eyebrow">${diagnostic ? 'Диагностика завершена' : passed ? 'Отличная работа' : 'Есть над чем поработать'}</span>
            <h2>${diagnostic ? 'Маршрут готов' : percent >= 90 ? 'Почти идеально!' : percent >= 70 ? 'Хороший результат' : percent >= 50 ? 'Нужна практика' : 'Разберём ошибки'}</h2>
            <p class="text-muted">Правильных ответов: ${correctCount} из ${feedback.length}. ${diagnostic ? 'Результат использован для выбора стартовой недели и фокусных тем.' : passed ? 'Порог пройден.' : 'Рекомендуем повторить тему и попробовать снова.'}</p>
          </div>
        </div>
        ${resultExtra}
        <div class="stack mt-24">
          ${feedback.map((item, index) => {
            const question = questions.find((row) => row.id === item.questionId);
            return `<div class="card card-pad feedback-item ${item.correct ? 'correct' : 'incorrect'}">
              <div class="row-between mb-12">
                <strong>${index + 1}. ${escapeHtml(question?.prompt || 'Вопрос')}</strong>
                <span class="badge ${item.correct ? 'badge-primary' : 'badge-danger'}">${item.correct ? 'Верно' : 'Ошибка'}</span>
              </div>
              <div class="feedback-answer"><span>Ваш ответ:</span> ${escapeHtml(formatAnswer(item.answer))}</div>
              ${!item.correct ? `<div class="feedback-answer"><span>Правильный ответ:</span> ${escapeHtml(formatAnswer(item.expected))}</div>` : ''}
              <div class="feedback-explain">${escapeHtml(item.explanation || '')}</div>
            </div>`;
          }).join('')}
        </div>
        <div class="row mt-24 row-wrap">
          <button class="btn btn-primary" id="quiz-retry">${icon('rotate-ccw', 17)} Пройти ещё раз</button>
          <button class="btn btn-outline" id="quiz-back">${icon('arrow-left', 17)} Назад</button>
        </div>
      </div>
    `;
    container.querySelector('#quiz-back')?.addEventListener('click', () => history.back());
    container.querySelector('#quiz-retry')?.addEventListener('click', () => {
      state.index = 0;
      state.answers = {};
      state.orderSelections = {};
      state.responseTimes = {};
      state.startedAt = {};
      state.submitted = false;
      state.result = null;
      state.remaining = timeLimitMin ? timeLimitMin * 60 : 0;
      state.globalStarted = Date.now();
      render();
      startTimer();
    });
    refreshIcons();
    toast(passed ? 'Тест пройден!' : 'Результат сохранён', passed ? 'success' : 'info');
  }

  function formatTimer(seconds) {
    const safe = Math.max(0, seconds);
    const min = Math.floor(safe / 60);
    const sec = safe % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function updateTimerDisplay() {
    const node = container.querySelector('#quiz-timer');
    if (node) node.innerHTML = `${icon('timer', 16)} ${formatTimer(state.remaining)}`;
    refreshIcons();
  }

  function startTimer() {
    if (!examMode || !timeLimitMin) return;
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(() => {
      state.remaining -= 1;
      if (state.remaining <= 0) {
        clearInterval(state.timer);
        toast('Время вышло. Тест отправляется.', 'info');
        submitQuiz();
      } else {
        updateTimerDisplay();
      }
    }, 1000);
  }

  state.globalStarted = Date.now();
  render();
  startTimer();

  return {
    destroy() {
      if (state.timer) clearInterval(state.timer);
    },
  };
}
