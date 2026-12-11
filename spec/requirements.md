# Requirements Document

## Introduction

This document specifies the requirements for Vy Memo English, an offline-first Progressive Web Application designed to help Brazilian Portuguese speakers memorize English vocabulary using spaced repetition. The application runs entirely in the browser with no server-side user data storage, using SQLite WASM for progress persistence and Microsoft Edge TTS for neural pronunciation synthesis.

The target users are individual learners studying English on their personal devices. The application follows a weekly/monthly retention cycle where new words are introduced gradually and reinforced through scheduled reviews. The interface is in Brazilian Portuguese with English vocabulary content.

## Glossary

| Term | Definition |
|------|------------|
| **Study Session** | A single user session where the user studies new words and reviews due items |
| **Queue Item** | A single word scheduled for the current study session |
| **Retention Stage** | The current memorization stage of a word (0-5) |
| **Review** | Evaluating one's memory of a previously studied word |
| **New Word** | A word the user has never studied before |
| **Spaced Repetition** | A learning technique that schedules reviews at increasing intervals |
| **TTS** | Text-to-speech synthesis for pronunciation playback |
| **PWA** | Progressive Web Application installable on mobile and desktop devices |
| **IndexedDB** | Browser database for offline data persistence |
| **SQLite WASM** | SQLite compiled to WebAssembly for relational data storage |

## Requirements

### 1. Study Session Management

#### 1.1 Session Queue Construction

WHEN a user initiates a study session, THE system SHALL construct a queue of words by combining:
- All due weekly review items (stages 1-3) whose review date is today or in the past
- All due monthly review items (stage 4) whose review date is today or in the past
- Random recall items (up to 3) from previously studied words not due today
- Manually queued words selected from the dictionary
- New words (up to the daily goal) from the active difficulty level

WHEN the queue is assembled, THE system SHALL shuffle all items using a stable hash-based algorithm keyed by the current date and session seed.

WHEN a new word is added to the queue, THE system SHALL NOT consume a slot from the daily new word quota if the word is already in the user's memory records.

#### 1.2 Daily New Word Quota

THE user SHALL be able to configure a daily goal of new words with preset options of 3, 5, 7, 10, or 15 (default: 5).

WHEN the session queue is constructed, THE system SHALL limit new word additions to the configured daily goal minus any new words already studied today.

WHEN a user requests extra words during a session, THE system SHALL temporarily increase the new word quota for the current session only.

#### 1.3 Session Completion Tracking

THE system SHALL track daily statistics including:
- Number of new words studied
- Number of reviews completed
- Number of correct responses

THE system SHALL update these statistics in real-time as the user progresses through the session.

---

### 2. Spaced Repetition Engine

#### 2.1 Retention Stages

THE system SHALL define 6 retention stages for vocabulary words:

| Stage | Description | Interval After Review |
|-------|-------------|----------------------|
| 0 | Newly studied | 1 day |
| 1 | First reinforcement | 2 days |
| 2 | Second reinforcement | 4 days |
| 3 | Weekly consolidation | 30 days |
| 4 | Monthly review | 30 days |
| 5 | Mastered | 60 days |

WHEN a word has no memory record, THE system SHALL initialize it at stage 1 with a 1-day interval.

#### 2.2 Quality-Based Scheduling

WHEN the user evaluates a word's recall with quality "forgot", THE system SHALL reset the word to stage 0, set the interval to 1 day, and increment the lapses count.

WHEN the user evaluates a word's recall with quality "good", THE system SHALL progress the stage and interval according to the standard schedule (1d → 2d → 4d → 30d → 30d → 60d).

WHEN the user evaluates a word's recall with quality "hard", THE system SHALL delay progress with reduced intervals (stages 1-3 get 1d, 2-3d, 7d respectively).

WHEN the user evaluates a word's recall with quality "easy", THE system SHALL accelerate progress with extended intervals (new→3d, 1→7d, 2/3→30d, others→60d).

#### 2.3 Manual Status Management

WHEN the user marks a word as "learned", THE system SHALL set its stage to 5, interval to 60 days, and manual status to "learned".

WHEN the user marks a word for "review later", THE system SHALL postpone its next review date by a configurable number of days (default 1), preserving its stage if ≤3 or resetting to stage 1 if higher.

LEARNED words SHALL NOT appear in the due review queue or random recall pool.

---

### 3. Vocabulary Dictionary

#### 3.1 Dictionary Content

THE system SHALL provide access to a vocabulary dictionary containing English words with:
- English word (lowercase, unique identifier)
- Portuguese translation (short, single meaning)
- Part of speech (noun, verb, adjective, adverb, preposition, conjunction, pronoun, interjection)
- Difficulty level (basic, intermediate, advanced)

THE dictionary SHALL be organized into three balanced levels with approximately equal word counts.

WITHIN each difficulty level, THE system SHALL sort entries alphabetically by English word.

#### 3.2 Dictionary Search and Filtering

THE system SHALL provide a search function that matches against both English and Portuguese translations.

THE search SHALL normalize input text by converting to lowercase and removing accents (NFD decomposition).

WHEN searching, THE system SHALL match partial words in both languages.

THE user SHALL be able to filter the dictionary by:
- Difficulty level (basic, intermediate, advanced, or all)
- Part of speech
- Memory status (new, studying, mastered)

#### 3.3 Dictionary Pagination

THE dictionary view SHALL display entries in pages of 50 items each.

THE system SHALL show the total count of matching entries and the current page position.

---

### 4. Pronunciation

#### 4.1 Text-to-Speech Playback

THE system SHALL provide pronunciation playback for English words using:
- Microsoft Edge TTS (primary) via serverless function
- Browser Web Speech API (fallback)

WHEN the user requests pronunciation, THE system SHALL first check the local audio cache.

WHEN a cached audio entry exists, THE system SHALL play it immediately without network requests.

WHEN no cached entry exists and the network is available, THE system SHALL fetch the audio from the TTS endpoint.

WHEN the network is unavailable or the TTS endpoint fails, THE system SHALL fall back to the browser's Web Speech API.

#### 4.2 Audio Configuration

THE user SHALL be able to select from available Edge TTS voices with different accents and genders.

THE user SHALL be able to configure speech rate between 0.5x and 1.5x.

THE user SHALL be able to select the TTS provider (Edge or Browser).

#### 4.3 Portuguese Phonetic Transcription

THE system SHALL display a Portuguese phonetic approximation for English words to guide pronunciation.

THE phonetic transcription SHALL be based on a curated dictionary of common irregular pronunciations combined with phonetic rules.

WHEN the user's pronunciation preference is disabled, THE system SHALL hide the phonetic transcription.

---

### 5. Progress Persistence

#### 5.1 Local Database

THE system SHALL store all user progress in SQLite WASM database running entirely in the browser.

THE database SHALL persist across browser sessions by saving to IndexedDB.

THE database schema SHALL include:
- word_memory: word_id, stage, interval_days, repetitions, lapses, manual_status, first_studied_date, last_reviewed_date, next_review_date
- daily_logs: date, new_words_studied, reviews_completed, correct_count
- queued_words: word_id, position
- app_meta: key, value

#### 5.2 Backup and Restore

THE user SHALL be able to export their progress as JSON.

THE user SHALL be able to import progress from a JSON backup file.

THE system SHALL validate the imported JSON structure and reject incompatible files with an error message.

THE user SHALL be able to export their progress as a raw SQLite binary file.

THE user SHALL be able to import progress from a SQLite binary file.

#### 5.3 Progress Reset

THE user SHALL be able to reset all progress after explicit confirmation.

WHEN reset is confirmed, THE system SHALL clear all records, logs, and preferences.

---

### 6. Streak Tracking

THE system SHALL track the user's consecutive day study streak.

THE streak SHALL start at 1 on the first study day.

WHEN the user studies on consecutive days, THE streak SHALL increment by 1.

WHEN the user misses a day (last study date was more than 1 day ago), THE streak SHALL reset to 1.

STUDYING multiple times in the same day SHALL NOT increment the streak.

---

### 7. User Preferences

THE user SHALL be able to configure:
- Daily new word goal (3, 5, 7, 10, 15)
- Active difficulty level filter for new words
- Study direction (English→Portuguese or Portuguese→English)
- Exercise mode (flashcard or typing)
- Auto-play pronunciation
- Show phonetic transcription
- TTS provider selection
- TTS voice selection
- TTS rate

Default preferences SHALL match the standard configuration (5 new words, basic level, English→Portuguese, flashcard mode, auto-speak enabled, show phonetic enabled, Edge TTS, default voice).

---

### 8. Offline Capability

THE system SHALL function as a Progressive Web Application installable on the user's device.

THE system SHALL be fully functional offline using cached data.

THE system SHALL cache audio entries for previously played pronunciations.

THE system SHALL display an offline indicator when network connectivity is unavailable.