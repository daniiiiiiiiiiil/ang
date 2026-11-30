# ER-диаграмма

Основные сущности PostgreSQL. Полная схема — в [`prisma/schema.prisma`](../prisma/schema.prisma).

```mermaid
erDiagram
  USER ||--o| USER_PROFILE : has
  USER ||--o{ LESSON_PROGRESS : tracks
  USER ||--o{ EXERCISE_ATTEMPT : makes
  USER ||--o{ QUESTION_ATTEMPT : answers
  USER ||--o{ TEST_ATTEMPT : passes
  USER ||--o{ USER_VOCABULARY : learns
  USER ||--o{ VOCABULARY_REVIEW : reviews
  USER ||--o{ LEARNING_SESSION : studies
  USER ||--o{ VIDEO_PROGRESS : watches
  USER ||--o{ LISTENING_ATTEMPT : listens
  USER ||--o{ READING_ATTEMPT : reads
  USER ||--o{ SPEAKING_RECORDING : records
  USER ||--o{ WRITING_SUBMISSION : writes
  USER ||--o{ USER_ACHIEVEMENT : unlocks

  COURSE ||--o{ LEVEL : contains
  LEVEL ||--o{ MODULE : contains
  LEVEL ||--o{ GRAMMAR_TOPIC : includes
  MODULE ||--o{ WEEK : contains
  WEEK ||--o{ LESSON : schedules
  WEEK ||--o{ TEST : has

  LESSON ||--o{ LESSON_SECTION : contains
  LESSON ||--o{ EXERCISE : includes
  GRAMMAR_TOPIC ||--o| LESSON : explains
  GRAMMAR_TOPIC ||--o{ GRAMMAR_EXAMPLE : has
  GRAMMAR_TOPIC ||--o{ VIDEO_MATERIAL : illustrates
  GRAMMAR_TOPIC ||--o{ EXERCISE : practices
  GRAMMAR_TOPIC ||--o{ TEST_QUESTION : assesses

  EXERCISE ||--o{ EXERCISE_QUESTION : contains
  EXERCISE ||--o{ EXERCISE_ATTEMPT : attempted
  EXERCISE_QUESTION ||--o{ QUESTION_ATTEMPT : graded
  EXERCISE_ATTEMPT ||--o{ QUESTION_ATTEMPT : groups

  TEST ||--o{ TEST_QUESTION : contains
  TEST ||--o{ TEST_ATTEMPT : attempted

  VOCABULARY_CATEGORY ||--o{ VOCABULARY_WORD : groups
  VOCABULARY_WORD ||--o{ WORD_EXAMPLE : has
  VOCABULARY_WORD ||--o{ USER_VOCABULARY : added
  USER_VOCABULARY ||--o{ VOCABULARY_REVIEW : history

  VIDEO_MATERIAL ||--o{ VIDEO_PROGRESS : watched
  LISTENING_MATERIAL ||--o{ LISTENING_ATTEMPT : attempted
  READING_MATERIAL ||--o{ READING_ATTEMPT : attempted
  SPEAKING_TASK ||--o{ SPEAKING_RECORDING : recorded
  WRITING_TASK ||--o{ WRITING_SUBMISSION : submitted
  ACHIEVEMENT ||--o{ USER_ACHIEVEMENT : awarded

  USER {
    string id PK
    string email UK
    string passwordHash
    enum role
    int xp
    int streak
    datetime lastStudyDate
  }
  USER_PROFILE {
    string userId FK
    enum currentLevel
    enum targetLevel
    int currentWeek
    boolean onboardingCompleted
    json weaknesses
    json studyPlan
    int daysPerWeek
    int minutesPerDay
  }
  COURSE {
    string id PK
    string slug UK
    string title
  }
  LEVEL {
    string id PK
    string courseId FK
    enum code UK
    int order
  }
  MODULE {
    string id PK
    string levelId FK
    int number
  }
  WEEK {
    string id PK
    string moduleId FK
    int number
    json dailyPlan
  }
  LESSON {
    string id PK
    string weekId FK
    string grammarTopicId FK
    string slug UK
    enum level
    enum type
  }
  GRAMMAR_TOPIC {
    string id PK
    string levelId FK
    string slug UK
    enum level
    string theoryMd
    json tables
    json commonMistakes
  }
  GRAMMAR_EXAMPLE {
    string id PK
    string topicId FK
    string en
    string ru
  }
  LESSON_SECTION {
    string id PK
    string lessonId FK
    string kind
    json content
  }
  EXERCISE {
    string id PK
    string slug UK
    string topicId FK
    string lessonId FK
    enum type
    enum skill
  }
  EXERCISE_QUESTION {
    string id PK
    string exerciseId FK
    enum type
    string prompt
    json options
    json correctAnswer
  }
  EXERCISE_ATTEMPT {
    string id PK
    string userId FK
    string exerciseId FK
    int score
    int maxScore
    json answers
  }
  QUESTION_ATTEMPT {
    string id PK
    string userId FK
    string questionId FK
    boolean correct
    int responseMs
  }
  TEST {
    string id PK
    string slug UK
    string weekId FK
    enum type
    enum level
  }
  TEST_QUESTION {
    string id PK
    string testId FK
    string topicId FK
    enum skill
    json correctAnswer
  }
  TEST_ATTEMPT {
    string id PK
    string userId FK
    string testId FK
    int score
    boolean passed
  }
  VOCABULARY_CATEGORY {
    string id PK
    string slug UK
    string titleRu
  }
  VOCABULARY_WORD {
    string id PK
    string categoryId FK
    string word
    string translation
    string ipa
    enum level
    string example
    string exampleRu
  }
  USER_VOCABULARY {
    string id PK
    string userId FK
    string wordId FK
    float easeFactor
    int intervalDays
    int repetitions
    datetime nextReviewAt
  }
  VOCABULARY_REVIEW {
    string id PK
    string userVocabId FK
    int quality
    boolean correct
    int responseMs
  }
  VIDEO_MATERIAL {
    string id PK
    string slug UK
    string youtubeId
    string channel
    enum level
    string sourceUrl
  }
  VIDEO_PROGRESS {
    string id PK
    string userId FK
    string videoId FK
    boolean completed
  }
  LISTENING_MATERIAL {
    string id PK
    string slug UK
    string audioUrl
    string transcript
    json questions
  }
  LISTENING_ATTEMPT {
    string id PK
    string userId FK
    string materialId FK
    int score
  }
  READING_MATERIAL {
    string id PK
    string slug UK
    string text
    json newWords
    json questions
  }
  READING_ATTEMPT {
    string id PK
    string userId FK
    string materialId FK
    int score
  }
  SPEAKING_TASK {
    string id PK
    string slug UK
    json questions
    json dialogue
  }
  SPEAKING_RECORDING {
    string id PK
    string userId FK
    string taskId FK
    string filePath
    int durationSec
  }
  WRITING_TASK {
    string id PK
    string slug UK
    int minWords
    int maxWords
    json checklist
  }
  WRITING_SUBMISSION {
    string id PK
    string userId FK
    string taskId FK
    enum status
    int wordCount
  }
  ACHIEVEMENT {
    string id PK
    string slug UK
    json criterion
    int xpReward
  }
  USER_ACHIEVEMENT {
    string id PK
    string userId FK
    string achievementId FK
  }
  LEARNING_SESSION {
    string id PK
    string userId FK
    int minutes
    int xp
  }
```
