# Exam Study

(Repo name: cloud-study.) A study tracker for certification exams that fits around shift work. It tells you what to review today, schedules reviews on your days off, and shows whether you're ready to book the exam.

**Live app:** https://shadykadry.github.io/cloud-study/ · **[Try it with sample data](https://shadykadry.github.io/cloud-study/?demo)**

Comes with two exams; switch in Settings, and each keeps its own topics, hours, practice scores and date:

- **Google Cloud Associate Cloud Engineer**, grouped by the sections of Google's exam guide.
- **ITIL Foundation (Version 5)**, one topic per topic of PeopleCert's syllabus v5.0 (February 2026), grouped by its 7 categories with their exam weights. 40 questions, 60 minutes, closed book, pass mark 65%.

Edit, add or delete topics to match the current guide. Not affiliated with Google, PeopleCert or AXELOS. ITIL® is a registered trademark of PeopleCert.

## Study every day
- **Daily card goal** (15 by default, in Settings) at the top of Cards.
- **Study streak with freezes**: answering a card or logging a session counts; every 7 days in a row earns a freeze (hold 2). Kept when you switch exams.
- **Keep going**: when today's cards are done but the goal isn't, practise the cards due soonest, or a few more new ones.

## What it does

| Screen | What you get |
|--------|--------------|
| **Plan** | Days to the exam, days off before it, and how many hours each day off needs to reach your target. Topics due for review today, a few new topics to start, a form to log study time, and the next 14 days with your shifts and reviews due on each. |
| **Topics** | Every topic by exam section, with how well you know it (Lost / Shaky / OK / Solid), when it's next due, and progress per section. |
| **Cards** | Flashcards: the ITIL 5 key terms (plain-words definitions written for this app, 88 cards) plus any you add yourself. Show the answer, then *Got it* or *Not yet*. Simple Leitner boxes (1, 3, 7, 14, 30 days), due dates moved to your days off, up to 10 new cards a day. |
| **Exam** | Mock exams from your own multiple-choice questions: write them per topic or import a JSON list, then take a timed mock spread over the sections like the syllabus (ITIL 5: 40 questions, 60 minutes, pass mark 65%; ACE: 50 questions, 120 minutes, aiming for 70%). Answers are saved as you go, the score goes into Progress, and topics you got wrong turn Shaky with a review by tomorrow. No official questions are included: they're copyrighted. |
| **Progress** | Hours per week, time per section, practice test scores, and a plain "ready to book?" check. |
| **Settings** | Which exam, exam name and date, target hours, using your roster, sync status, theme, backup and restore. |

### How reviews are scheduled

After studying a topic, rate how well you know it. The less sure you are, the sooner it comes back:

| Rating | Next review |
|--------|-------------|
| Lost | tomorrow |
| Shaky | in 3 days |
| OK | in 7 days |
| Solid | in 16 days, then 32, then 60 if it stays Solid |

Everything comes back at least once before the exam date.

### Your shifts

If you use [Shift Rhythm](https://github.com/ShadyKadry/shift-rhythm) in the same browser, Cloud Study reads its roster (read-only; it never changes anything there). Reviews then move to your next day off, up to 3 days later, and the Plan screen counts your days off before the exam. Days you haven't filled in yet are estimated from the ones you have, once there are at least two weeks of roster. Turn it off in Settings.

This works because both apps live on the same site (`shadykadry.github.io`), so they share the browser's storage.

### "Ready to book?"

Two checks, both a rule of thumb and not a prediction:
- every exam section has at least 70% of its topics rated OK or Solid
- your last two practice tests scored 80% or more

Google doesn't publish the pass mark.

## Install on your phone

Open the live app in Chrome on Android → menu → **Add to Home screen**. It works offline after the first visit.

## Your data

Stored in your browser (`localStorage`). No account and no tracking. **Settings → Export backup** saves everything as JSON; **Import backup** restores it.

**Sync (optional, nothing to set up here):** if [Shift Rhythm](https://github.com/ShadyKadry/shift-rhythm)’s sync is on in the same browser, Exam Study uses the same secret GitHub gist, token and passphrase (the apps share the site, so they share that setting). Your study data goes into its own file, `exam-study.json`, encrypted the same way, and syncs on start, when you come back to the app, and a few seconds after each change. Newest copy wins. A device with the wrong passphrase never uploads.

## Run it locally

No build step, no dependencies. Node 20+ is only needed for the dev server and tests.

```
npm start      # http://localhost:5173
npm test       # logic tests (node --test)
npm run icons  # regenerate the PNG icons
```

## How it's built

Plain HTML, CSS and JavaScript modules. `js/study.js` holds the study logic and `js/exam.js` the mock exams (pure functions, tested in `tests/`). Each screen is a module in `js/views/`. The app opens from files stored on the device, so it starts at once even offline; a new version downloads in the background (`sw.js`, `js/updates.js`). GitHub Actions runs the tests and deploys to GitHub Pages on every push to `main`.

## License

MIT
