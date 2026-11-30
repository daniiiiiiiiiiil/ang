export const COURSE = {
  slug: 'english-a1-b1',
  title: 'Английский A1 → B1',
  subtitle: 'Полный курс с нуля до уверенного B1',
  description:
    'Структурированный курс для самостоятельного изучения английского языка: грамматика, 1900 слов, видео, аудирование, чтение, говорение, письмо, упражнения и тесты. 34 недели, 5 учебных дней в неделю, 1,5–2,5 часа в день.',
};

export const LEVELS = [
  {
    code: 'A1',
    title: 'A1 — Выживание',
    subtitle: 'База языка и простые повседневные ситуации',
    description:
      'Алфавит, базовые местоимения, to be, Present Simple, вопросы, числа, семья, дом, еда, покупки и простая коммуникация. Цель — уверенно рассказать о себе и справиться с типовыми ситуациями.',
    order: 1,
    targetWeeks: 13,
  },
  {
    code: 'A2',
    title: 'A2 — Повседневное общение',
    subtitle: 'Прошлое, планы, сравнения и опыт',
    description:
      'Past Simple, Present Perfect, условные предложения, модальные глаголы, сравнения, планы и рассказы о прошлом. Цель — поддерживать разговор на бытовые темы и понимать простые тексты и аудио.',
    order: 2,
    targetWeeks: 11,
  },
  {
    code: 'B1',
    title: 'B1 — Уверенный пользователь',
    subtitle: 'Сложные времена, аргументация и беглость',
    description:
      'Perfect Continuous, Past Perfect, пассив, косвенная речь, условные предложения, фразовые глаголы и связная речь. Цель — выражать мнение, аргументировать, понимать аутентичные материалы и писать связные тексты.',
    order: 3,
    targetWeeks: 10,
  },
];

export const MODULES = [
  { level: 'A1', number: 1, title: 'Фундамент', description: 'Первые слова, to be, артикли, множественное число и местоимения.', goal: 'Представиться и описать простые объекты.' },
  { level: 'A1', number: 2, title: 'Базовое общение', description: 'There is/are, have got, Present Simple, вопросы и предлоги.', goal: 'Рассказать о распорядке, доме и задать вопрос.' },
  { level: 'A1', number: 3, title: 'Уверенный A1', description: 'Can, императивы, исчисляемость, some/any, much/many, частотность.', goal: 'Говорить о возможностях, количестве и привычках.' },
  { level: 'A1', number: 4, title: 'Аттестация A1', description: 'Повторение всех тем A1 и промежуточная аттестация.', goal: 'Подтвердить уровень A1 и перейти к A2.' },
  { level: 'A2', number: 5, title: 'Прошлое и планы', description: 'Past Simple, Past Continuous, will, going to, договорённости.', goal: 'Рассказывать о прошлом и будущем.' },
  { level: 'A2', number: 6, title: 'Сравнения и обязанности', description: 'Степени сравнения, наречия, модальные глаголы, Present Perfect.', goal: 'Сравнивать, советовать и говорить об опыте.' },
  { level: 'A2', number: 7, title: 'Условия и опыт', description: 'Условные предложения, герундий, относительные придаточные, фразовые глаголы.', goal: 'Строить сложные бытовые высказывания.' },
  { level: 'A2', number: 8, title: 'Аттестация A2', description: 'Повторение A2 и промежуточный экзамен.', goal: 'Подтвердить A2 и перейти к B1.' },
  { level: 'B1', number: 9, title: 'Сложные времена', description: 'Perfect Continuous, Past Perfect, сравнение прошедших времён.', goal: 'Точно передавать длительность и последовательность.' },
  { level: 'B1', number: 10, title: 'Гипотезы и пассив', description: 'Second Conditional, would, пассив, косвенная речь.', goal: 'Выражать гипотезы и пересказывать чужие слова.' },
  { level: 'B1', number: 11, title: 'Точность и связи', description: 'Продвинутые придаточные, модальные предположения, будущее длительное, связки.', goal: 'Говорить и писать связно и точно.' },
  { level: 'B1', number: 12, title: 'Финальный B1', description: 'Wish/if only, каузатив, повторение и финальный экзамен.', goal: 'Подтвердить уверенный B1.' },
];

// 34 weeks. Each week has two grammar topics (except review weeks), a vocabulary
// category, and a control test. The seed script builds detailed daily plans.
export const WEEKS = [
  { number: 1, level: 'A1', module: 1, title: 'Знакомство и алфавит', goal: 'Представиться, назвать имя и возраст, произнести слово по буквам.', grammar: ['alphabet-spelling', 'subject-pronouns'], vocab: ['personal-information'] },
  { number: 2, level: 'A1', module: 1, title: 'Я и мой мир', goal: 'Рассказать, кто вы, откуда вы и кем работаете.', grammar: ['verb-to-be', 'articles'], vocab: ['family'] },
  { number: 3, level: 'A1', module: 1, title: 'Дом и вещи', goal: 'Описать дом, комнаты и предметы, используя множественное число.', grammar: ['plural-nouns', 'possessive-adjectives'], vocab: ['house'] },
  { number: 4, level: 'A1', module: 1, title: 'Моё и чужое', goal: 'Указать принадлежность и показать предметы.', grammar: ['possessive-pronouns', 'demonstrative-pronouns'], vocab: ['daily-routine'] },
  { number: 5, level: 'A1', module: 2, title: 'Что есть вокруг', goal: 'Описать наличие предметов и рассказать о том, что у вас есть.', grammar: ['there-is-there-are', 'have-got'], vocab: ['food'] },
  { number: 6, level: 'A1', module: 2, title: 'Мой день', goal: 'Рассказать о распорядке дня и привычках.', grammar: ['present-simple', 'adverbs-frequency'], vocab: ['shopping'] },
  { number: 7, level: 'A1', module: 2, title: 'Здесь и сейчас', goal: 'Описать действия в момент речи и отличить их от привычек.', grammar: ['present-continuous', 'present-simple-vs-continuous'], vocab: ['clothes'] },
  { number: 8, level: 'A1', module: 2, title: 'Вопросы и ответы', goal: 'Задавать общие и специальные вопросы.', grammar: ['questions-negatives', 'wh-questions'], vocab: ['work', 'common-phrases'] },
  { number: 9, level: 'A1', module: 3, title: 'Где и когда', goal: 'Правильно использовать предлоги места и времени.', grammar: ['prepositions-place', 'prepositions-time'], vocab: ['city'] },
  { number: 10, level: 'A1', module: 3, title: 'Я могу', goal: 'Говорить о способностях, просить и давать указания.', grammar: ['can-cant', 'imperatives'], vocab: ['transport'] },
  { number: 11, level: 'A1', module: 3, title: 'Сколько?', goal: 'Говорить о количестве и считать предметы.', grammar: ['countable-uncountable', 'some-any'], vocab: ['money'] },
  { number: 12, level: 'A1', module: 3, title: 'Люди и вещи', goal: 'Использовать much/many и объектные местоимения.', grammar: ['much-many', 'object-pronouns'], vocab: ['health', 'everyday-expressions'] },
  { number: 13, level: 'A1', module: 4, title: 'Аттестация A1', goal: 'Повторить весь A1 и подтвердить уровень на экзамене.', grammar: [], vocab: ['personal-information', 'family'], testType: 'INTERMEDIATE' },
  { number: 14, level: 'A2', module: 5, title: 'Вчера и раньше', goal: 'Рассказать о прошлых событиях.', grammar: ['past-simple', 'regular-irregular-verbs'], vocab: ['education'] },
  { number: 15, level: 'A2', module: 5, title: 'История в деталях', goal: 'Описать процесс в прошлом и задать вопросы.', grammar: ['past-continuous', 'question-forms'], vocab: ['hobbies'] },
  { number: 16, level: 'A2', module: 5, title: 'Планы и прогнозы', goal: 'Говорить о будущем с will и going to.', grammar: ['will', 'going-to'], vocab: ['sports'] },
  { number: 17, level: 'A2', module: 5, title: 'Договорённости', goal: 'Обсуждать будущие договорённости и прошлые возможности.', grammar: ['present-continuous-future', 'could-couldnt'], vocab: ['travel'] },
  { number: 18, level: 'A2', module: 6, title: 'Сравниваем', goal: 'Сравнивать людей, места и действия.', grammar: ['comparatives-superlatives', 'adverbs-manner'], vocab: ['weather'] },
  { number: 19, level: 'A2', module: 6, title: 'Правила и советы', goal: 'Говорить об обязанностях, запретах и давать советы.', grammar: ['must-have-to-should', 'too-enough'], vocab: ['nature'] },
  { number: 20, level: 'A2', module: 6, title: 'Мой опыт', goal: 'Рассказать об опыте с Present Perfect.', grammar: ['present-perfect', 'for-since'], vocab: ['relationships'] },
  { number: 21, level: 'A2', module: 6, title: 'Опыт и прошлое', goal: 'Различать Present Perfect и Past Simple.', grammar: ['present-perfect-vs-past-simple', 'ever-never-already-yet-just'], vocab: ['emotions'] },
  { number: 22, level: 'A2', module: 7, title: 'Если...', goal: 'Строить реальные условия и говорить о привычках.', grammar: ['zero-conditional', 'first-conditional'], vocab: ['personality', 'collocations'] },
  { number: 23, level: 'A2', module: 7, title: 'Глаголы и придаточные', goal: 'Использовать герундий, инфинитив и относительные придаточные.', grammar: ['gerund-infinitive', 'relative-clauses'], vocab: ['communication'] },
  { number: 24, level: 'A2', module: 8, title: 'Аттестация A2', goal: 'Повторить A2 и подтвердить уровень на экзамене.', grammar: ['phrasal-verbs'], vocab: ['business', 'phrasal-verbs'], testType: 'INTERMEDIATE' },
  { number: 25, level: 'B1', module: 9, title: 'Длительность и предпрошедшее', goal: 'Точно говорить о длительности и прошлом.', grammar: ['present-perfect-continuous', 'past-perfect'], vocab: ['technology'] },
  { number: 26, level: 'B1', module: 9, title: 'Прошлое в сравнении', goal: 'Выбирать между прошедшими временами и говорить о привычках.', grammar: ['past-tenses-comparison', 'used-to'], vocab: ['internet'] },
  { number: 27, level: 'B1', module: 9, title: 'Гипотезы', goal: 'Строить нереальные условия и мягкие высказывания.', grammar: ['second-conditional', 'would'], vocab: ['computers'] },
  { number: 28, level: 'B1', module: 10, title: 'Пассив и чужие слова', goal: 'Использовать пассив и косвенную речь.', grammar: ['passive-voice', 'reported-speech'], vocab: ['media'] },
  { number: 29, level: 'B1', module: 10, title: 'Точность и предположения', goal: 'Уточнять информацию и выражать предположения.', grammar: ['relative-clauses-advanced', 'modal-deduction'], vocab: ['news'] },
  { number: 30, level: 'B1', module: 10, title: 'Будущее и формы глагола', goal: 'Говорить о будущем процессе и точно выбирать герундий/инфинитив.', grammar: ['future-continuous', 'gerunds-infinitives-advanced'], vocab: ['society'] },
  { number: 31, level: 'B1', module: 11, title: 'Сравнения и детерминативы', goal: 'Сравнивать сложные идеи и точно использовать артикли.', grammar: ['complex-comparisons', 'articles-determiners', 'quantifiers'], vocab: ['environment', 'confusing-words'] },
  { number: 32, level: 'B1', module: 11, title: 'Связная речь', goal: 'Задавать разделительные вопросы и связывать идеи.', grammar: ['question-tags', 'linking-words'], vocab: ['entertainment'] },
  { number: 33, level: 'B1', module: 11, title: 'Сложные предложения', goal: 'Строить сложные предложения и выражать сожаление.', grammar: ['complex-sentences', 'wish-if-only'], vocab: ['social-life', 'linking-words'] },
  { number: 34, level: 'B1', module: 12, title: 'Финальный B1', goal: 'Повторить курс, выполнить финальный экзамен и подтвердить B1.', grammar: ['causative'], vocab: ['business', 'common-phrases'], testType: 'FINAL' },
];

export const WEEK_BY_NUMBER = new Map(WEEKS.map((week) => [week.number, week]));
