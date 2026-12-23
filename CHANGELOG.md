# Changelog

## 1.4.3 (2026-12-23)
- Fix: when a second device joins sync, the synced copy now always wins the first time. Before, a nearly empty device with a recent change could overwrite the real data. A copy of what the device had is kept in the browser.

## 1.4.2 (2026-12-20)
- Import backup: the file picker no longer greys out files on Android phones, which often save them without a file type. Files the app can't read are still rejected with a message.

## 1.4.1 (2026-12-20)

- Mock exam on phones: normal-sized answer buttons, and the timer bar stays visible below the top bar.
- ACE says "aim for 70%": Google doesn't publish a pass mark.
- Demo (`?demo`) has 12 made-up questions so you can try a mock exam.
- README covers the Exam tab.

## 1.4.0 (2026-12-20)

- Mock exams from your own questions (new Exam tab): write multiple-choice questions per topic or import them as JSON, then take a timed mock spread over the syllabus sections (ITIL 5: 40 questions, 60 min, pass 65%; ACE: 50, 120 min, 70%). The score goes into Progress, and wrong answers mark their topic Shaky with a review by tomorrow. No official questions included.

## 1.3.0 (2026-12-19)
- **Daily card goal** (default 15, in Settings) with a progress bar at the top of Cards.
- **Study streak** with **freezes** (one per 7 days in a row, hold 2). Answering a card or logging a session counts. Kept when you switch exams.
- **Keep going**: when today's cards are done but the goal isn't, practise the cards due soonest.
- Small celebrations for the first card of the day, the daily goal and streak milestones.

## 1.2.2 (2026-12-19)
- Flashcards remember the day you last answered them, so Home’s daily goals tick “Study” when you do cards.

## 1.2.1 (2026-12-13)
- **Home button** in the top bar: one tap back to [Home](https://shadykadry.github.io/), the page with all your apps.

## 1.2.0 (2026-12-13)

### Added
- **Cards**: flashcards for the ITIL 5 key terms (30% of the exam): 88 cards covering the terms the syllabus asks you to define, in plain words written for this app (not the official glossary text). Add your own cards for any exam. Leitner boxes with due dates on your days off; up to 10 new cards a day. Cards belong to their exam, like topics.
- **Sync through Shift Rhythm**: when Shift Rhythm’s sync is on in the same browser, study data syncs in the same secret, passphrase-encrypted gist as `exam-study.json`, so it is on all your devices and in the home server’s nightly backup. Nothing to set up. ([#2](https://github.com/ShadyKadry/cloud-study/issues/2), [#3](https://github.com/ShadyKadry/cloud-study/issues/3))

## 1.1.0 (2026-12-13)

### Added
- **ITIL Foundation (Version 5)** as a second exam, with one topic per syllabus topic from PeopleCert's syllabus v5.0 (February 2026), grouped by the 7 exam categories with their weights (Value System 40%, key terms 30%, …). Ready-to-book check aims for 75% on practice tests (pass mark is 65%); target 20 study hours.
- **Switch exams** in Settings → Studying for. Each exam keeps its own topics, study time, practice scores, date and target; switching back restores them.

### Changed
- Renamed to **Exam Study** (same address).

## 1.0.0 (2026-12-12)
- First release: Associate Cloud Engineer topics, Lost/Shaky/OK/Solid ratings with spaced reviews, reviews moved to days off using Shift Rhythm's roster, exam countdown with hours per day off, study time log, hours per week, practice test scores, "ready to book?" check, JSON backup, dark/light theme, offline PWA, `?demo` sample data.
