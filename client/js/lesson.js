import { api } from './api.js';
import { openExercise } from './components/exercise-runner.js';
import { mountLayout } from './layout.js';
import { escapeHtml, icon, levelBadge, refreshIcons, renderMarkdown, renderTable, toast } from './ui.js';

const TYPE_LABELS = {
  MULTIPLE_CHOICE: 'Выбор ответа',
  FILL_BLANKS: 'Пропуски',
  WORD_ORDER: 'Порядок слов',
  SENTENCE_BUILDING: 'Сборка предложения',
  TRANSLATION: 'Перевод',
  MATCHING: 'Соответствия',
  TRUE_FALSE: 'Верно / неверно',
  ERROR_CORRECTION: 'Исправление ошибки',
  DIALOGUE: 'Диалог',
  CHOOSE_FORM: 'Выбор формы',
  SHORT_ANSWER: 'Короткий ответ',
  LISTENING: 'Аудирование',
  READING: 'Чтение',
};

function videoBlock(video) {
  return `<div class="lesson-section">
    <div class="lesson-section-head">${icon('play-square', 18)}<h2>Видеоурок</h2></div>
    <div class="video-frame">
      <iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.youtubeId)}?rel=0" title="${escapeHtml(video.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>
    </div>
    <p class="text-xs text-muted mt-8">Если плеер не загружается из-за региональных ограничений, откройте видео по кнопке «Источник» и вернитесь к заданиям.</p>
    <div class="row-between mt-12 row-wrap">
      <div><strong style="font-size:.9rem">${escapeHtml(video.title)}</strong><div class="text-xs text-muted">${escapeHtml(video.channel)} · ${levelBadge(video.level)}</div></div>
      <div class="row">
        <a class="btn btn-sm btn-ghost" href="${escapeHtml(video.sourceUrl)}" target="_blank" rel="noopener noreferrer">${icon('external-link', 15)} Источник</a>
        <button class="btn btn-sm btn-outline" data-video-done="${video.id}">${icon('check', 15)} Отметить просмотр</button>
      </div>
    </div>
    ${(video.preQuestions || []).length ? `<div class="alert alert-info mt-12">${icon('circle-help', 18)}<div><strong>Перед просмотром</strong><ul style="margin-top:6px;padding-left:18px;list-style:disc;font-size:.82rem">${video.preQuestions.map((question) => `<li>${escapeHtml(question)}</li>`).join('')}</ul></div></div>` : ''}
  </div>`;
}

function renderLesson(content, data) {
  const lesson = data.lesson;
  const topic = lesson.grammarTopic;
  const progress = lesson.progress;
  const exercises = topic?.exercises?.length ? topic.exercises : (lesson.exercises || []);
  const videos = topic?.videos || [];
  const objectives = Array.isArray(lesson.objectives) ? lesson.objectives : [];
  const week = lesson.week;
  const isComplete = progress?.status === 'COMPLETED';

  const theory = topic ? `
    <section class="lesson-section">
      <div class="lesson-section-head">${icon('book-open-text', 18)}<h2>Теория</h2></div>
      <div class="card card-pad prose" id="lesson-theory">${renderMarkdown(topic.theoryMd)}</div>
    </section>
    ${(topic.tables || []).length ? `<section class="lesson-section">
      <div class="lesson-section-head">${icon('table-2', 18)}<h2>Таблицы</h2></div>
      ${topic.tables.map((table) => `<div class="card card-pad mb-12"><h4 class="mb-12">${escapeHtml(table.title || '')}</h4>${renderTable(table)}</div>`).join('')}
    </section>` : ''}
    <section class="lesson-section">
      <div class="lesson-section-head">${icon('quote', 18)}<h2>Примеры</h2></div>
      <div class="example-list">
        ${(topic.examples || []).map((example) => `<div class="example-item"><strong>${escapeHtml(example.en)}</strong><div class="ru">${escapeHtml(example.ru)}</div>${example.note ? `<div class="note">${escapeHtml(example.note)}</div>` : ''}</div>`).join('')}
      </div>
    </section>
    ${(topic.commonMistakes || []).length ? `<section class="lesson-section">
      <div class="lesson-section-head">${icon('triangle-alert', 18)}<h2>Типичные ошибки</h2></div>
      <div class="card card-pad">
        <table class="mistake-table">
          <thead><tr><th>Неправильно</th><th>Правильно</th><th>Почему</th></tr></thead>
          <tbody>${topic.commonMistakes.map((mistake) => `<tr><td class="wrong">${escapeHtml(mistake.wrong)}</td><td class="correct">${escapeHtml(mistake.correct)}</td><td>${escapeHtml(mistake.ru || '')}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </section>` : ''}
  ` : `
    <section class="lesson-section">
      <div class="card card-pad prose">${renderMarkdown(lesson.content?.theoryMd || 'Материал урока доступен в упражнениях ниже.')}</div>
    </section>
  `;

  content.innerHTML = `
    <div class="lesson-crumbs">
      <a href="/pages/course.html">Программа</a>${icon('chevron-right', 14)}
      <span>${escapeHtml(week?.module?.level?.code || lesson.level)}</span>${icon('chevron-right', 14)}
      <span>Неделя ${week?.number || '—'}</span>${icon('chevron-right', 14)}
      <span>${escapeHtml(lesson.title)}</span>
    </div>
    <div class="lesson-head">
      <span class="eyebrow">${icon('book-open-text', 14)} Грамматический урок · ${lesson.durationMin} мин</span>
      <h1>${escapeHtml(lesson.title)}</h1>
      <div class="lesson-en">${escapeHtml(lesson.subtitle || '')}</div>
      <p>${escapeHtml(topic?.summary || '')}</p>
      <div class="lesson-objectives">${objectives.map((item) => `<span>${escapeHtml(item)}</span>`).join('')}</div>
    </div>

    <div class="lesson-wrap">
      <div>
        ${videos.length ? videoBlock(videos[0]) : ''}
        ${theory}
        <section class="lesson-section" id="practice">
          <div class="lesson-section-head">${icon('pencil-line', 18)}<h2>Практика</h2></div>
          ${exercises.length ? `<div class="exercise-mini-list">${exercises.map((exercise) => `
            <button class="exercise-mini" data-exercise="${escapeHtml(exercise.slug)}">
              <span>${icon('play', 14)}</span>
              <span><strong>${escapeHtml(exercise.title)}</strong><small>${TYPE_LABELS[exercise.type] || exercise.type}${exercise._count?.questions ? ` · ${exercise._count.questions} вопросов` : ''}</small></span>
              <span class="badge">${exercise.level || lesson.level}</span>
            </button>
          `).join('')}</div>` : `<div class="alert alert-info">${icon('info', 18)}<div>Упражнения к этому уроку появятся после загрузки контента.</div></div>`}
        </section>
      </div>
      <aside class="lesson-aside">
        <div class="card card-pad">
          <div class="card-header"><div><div class="card-title">${icon('circle-check-big', 18)} Прогресс</div><div class="card-subtitle">${isComplete ? 'Урок завершён' : 'Отметьте, когда закончите'}</div></div></div>
          <div class="progress mb-16"><span style="width:${progress?.progressPercent || 0}%"></span></div>
          <button class="btn ${isComplete ? 'btn-soft' : 'btn-primary'} btn-block" id="complete-lesson" ${isComplete ? 'disabled' : ''}>
            ${icon(isComplete ? 'check' : 'flag', 17)} ${isComplete ? 'Урок завершён' : 'Завершить урок'}
          </button>
          ${lesson.nextLesson ? `<a class="btn btn-outline btn-block mt-8" href="/pages/lesson.html?slug=${encodeURIComponent(lesson.nextLesson.slug)}">Следующий урок ${icon('arrow-right', 16)}</a>` : ''}
        </div>
        <div class="card card-pad">
          <div class="card-title mb-12">${icon('info', 18)} О теме</div>
          <div class="stack-sm text-small">
            <div class="row-between"><span class="text-muted">Уровень</span>${levelBadge(lesson.level)}</div>
            <div class="row-between"><span class="text-muted">Тип</span><span>Грамматика</span></div>
            <div class="row-between"><span class="text-muted">XP за урок</span><span>${lesson.xp} XP</span></div>
            <div class="row-between"><span class="text-muted">Упражнений</span><span>${exercises.length}</span></div>
          </div>
        </div>
        ${videos.length > 1 ? `<div class="card card-pad"><div class="card-title mb-12">${icon('play-square', 18)} Ещё видео</div><div class="lesson-video-list">${videos.slice(1, 3).map((video) => `<a class="lesson-video" href="/pages/videos.html?video=${encodeURIComponent(video.slug)}"><div class="lesson-video-thumb"><img src="${escapeHtml(video.thumbnailUrl)}" alt=""><span class="lesson-video-play"><span>${icon('play', 18)}</span></span></div><div class="lesson-video-info"><strong>${escapeHtml(video.title)}</strong><span>${escapeHtml(video.channel)}</span></div></a>`).join('')}</div></div>` : ''}
      </aside>
    </div>
  `;
  refreshIcons();

  content.querySelectorAll('[data-exercise]').forEach((button) => {
    button.addEventListener('click', () => openExercise(button.dataset.exercise));
  });
  content.querySelectorAll('[data-video-done]').forEach((button) => {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await api.post(`/api/videos/${button.dataset.videoDone}/progress`, { completed: true, watchedSeconds: 600 });
        toast('Просмотр отмечен, +10 XP', 'success');
        button.innerHTML = `${icon('check', 15)} Просмотрено`;
      } catch (error) {
        toast(error.message, 'error');
        button.disabled = false;
      }
    });
  });
  const completeButton = content.querySelector('#complete-lesson');
  completeButton?.addEventListener('click', async () => {
    completeButton.disabled = true;
    completeButton.innerHTML = '<span class="spinner"></span> Сохраняем...';
    try {
      const elapsed = Math.round((Date.now() - window.__lessonStartedAt) / 1000);
      const result = await api.post('/api/progress/lesson', {
        lessonId: lesson.id,
        progressPercent: 100,
        timeSpentSec: Math.min(7200, elapsed),
      });
      toast(result.xp ? `Урок завершён! +${result.xp} XP` : 'Прогресс сохранён', 'success');
      completeButton.className = 'btn btn-soft btn-block';
      completeButton.innerHTML = `${icon('check', 17)} Урок завершён`;
      content.querySelector('.lesson-aside .progress span').style.width = '100%';
    } catch (error) {
      toast(error.message, 'error');
      completeButton.disabled = false;
      completeButton.innerHTML = `${icon('flag', 17)} Завершить урок`;
    }
  });
}

async function init() {
  const slug = new URLSearchParams(location.search).get('slug') || new URLSearchParams(location.search).get('id');
  if (!slug) {
    location.href = '/pages/course.html';
    return;
  }
  const { content } = await mountLayout({ active: 'grammar', title: 'Урок', subtitle: 'Теория, видео и практика' });
  content.innerHTML = '<div class="skeleton" style="height:500px"></div>';
  window.__lessonStartedAt = Date.now();
  try {
    const data = await api.get(`/api/courses/lessons/${encodeURIComponent(slug)}`);
    renderLesson(content, data);
  } catch (error) {
    content.innerHTML = `<div class="empty"><div class="empty-icon">${icon('circle-x', 26)}</div><h3>Урок не найден</h3><p>${escapeHtml(error.message)}</p><a class="btn btn-primary mt-16" href="/pages/course.html">Вернуться к программе</a></div>`;
  }
}

init().catch((error) => toast(error.message || 'Ошибка загрузки урока', 'error'));
