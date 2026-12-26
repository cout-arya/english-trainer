# WellAnswered

**Talk in interviews like you talk to friends.**

This is not an English course for everyone. It is for college students and working
professionals who want to do well in interviews and speak easily in normal life.
It is for you if:

- **English itself makes you nervous.** Start with friendly talk about your day.
  Nobody corrects you while you speak.
- **You speak fine with friends, but freeze in interviews.** Practise with a
  friendly, a strict and a technical interviewer, then try any answer again.
- **You know your work, but get nervous explaining it in English.** Answer spoken
  questions about your own resume and projects.

## What is inside

- **Today** (`/today`): starts a talk with one tap. It shows three small quests for
  the day, a streak with a rest day, a weekly goal, and the days left until your
  interview.
- **Talk** (`/talk`): a spoken conversation with an AI partner about simple
  topics, with help when you are stuck.
- **Interviews** (`/interview`): a spoken interview with an AI interviewer who
  follows up on your answers. There are three styles: friendly HR, strict manager
  and technical lead. The report shows what to change first, and you can try any
  answer again.
- **Three rounds** (`/rounds`): the same answer in 2 minutes, 90 seconds and 60
  seconds, to speak with fewer pauses.
- **My stories** (`/stories`): tell a true story aloud and the app puts it in
  order: situation, action, result.
- **Puzzles** (`/puzzles`): sets of five short puzzles, some made from your own
  mistakes. The last one is said aloud.
- **Progress** (`/progress`): how your pauses, fillers, speed and mistakes have
  changed since you began, what to work on next, points and badges.
- **Reports** (`/reports`): every talk and interview is kept with a report. The top
  shows what to change first. Below it, you open what you want to study: grammar,
  vocabulary, pronunciation, confidence or the whole talk. An AI mentor explains
  it aloud like a lesson.
- **Questions** (`/questions`, under Interviews): 60 interview questions, plus
  questions written from your resume and target job.
- **Baseline test** (`/baseline`): four short recordings that give five starting
  numbers to improve on.
- **Profile** (`/profile`, `/welcome`): your goal, resume and job description.
- **Settings** (`/settings`): your account, and a small extra for S and SH.

## Start the app

You need [Node.js](https://nodejs.org) 22 or newer, and Chrome or Edge.

1. Unzip the folder and open a terminal inside it.
2. Run `npm install`
3. Run `npm run dev`
4. Open http://localhost:3000 and allow the microphone.

The trainer needs Azure. In the sound test, you can record all 30 words first.

## Connect Azure Speech

1. Sign in at https://portal.azure.com
2. Create a **Speech** resource and choose the **Free F0** pricing tier.
3. Open the resource, then **Keys and Endpoint**.
4. Copy `.env.example` to a new file named `.env.local`.
5. Paste **KEY 1** and the **Location/Region** (for example `centralindia`).
6. Stop the app with Ctrl+C, then run `npm run dev` again.
7. If you recorded sound test words earlier, open the sound test and press
   **Score saved recordings**.

Never share the key, paste it into a chat or upload `.env.local` to GitHub.
Git already ignores that file.

## Set up accounts

Accounts switch on when all five settings in `.env.local` are filled in. If a
setting is missing from your file, copy its line from `.env.example`.

**1. Database**

1. Create a free project at https://neon.com
2. Open **Connect** and copy the connection string.
3. Paste it after `DATABASE_URL=`
4. Run `npm run db:setup` to create the tables.

**2. Google sign-in**

1. Open https://console.cloud.google.com and create a project.
2. Open **Google Auth Platform** and fill in the app name and your email. Choose
   **External** users, then add your own email as a test user.
3. Open **Clients**, create a client and choose **Web application**.
4. Under **Authorised redirect URIs**, add
   `http://localhost:3000/api/auth/callback/google`
5. Copy the client ID and client secret into `GOOGLE_CLIENT_ID=` and
   `GOOGLE_CLIENT_SECRET=`

**3. The last two settings**

1. `BETTER_AUTH_SECRET=` needs long random text. This command makes one:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
2. `ALLOWED_EMAILS=` lists the Google emails that may sign in, with commas
   between them.

Restart the app and open http://localhost:3000/sign-in. Progress already saved in
that browser is copied to your account the first time you open the trainer.

## Connect Gemini and Deepgram

Talking, the baseline test and resume questions need an account and these two free
keys in `.env.local`:

1. `GEMINI_API_KEY=` from https://aistudio.google.com/apikey
2. `DEEPGRAM_API_KEY=` from https://console.deepgram.com

After an update that changes the database, run `npm run db:setup` again.

## Talk every day

1. Open **Talk**, choose a partner and pick a topic.
2. Listen to the question, then speak. The microphone opens by itself, and closes
   when you stop for about 3 seconds. **I'm done** sends your answer sooner.
3. Stuck? Press **Help me start** for two ways to begin.
4. Press **End the talk**. The report takes about 10 to 20 seconds, and more on a
   slow connection.
5. Read what to change first, or press **Listen to Kavya**, the AI mentor. Then
   open one part of the report at a time.

Headphones help, because the microphone cannot then hear your partner.

## Practise an interview

1. Add your goal and resume in **Profile**, and create your questions.
2. Open **Interviews**, choose an interviewer, a type and a length.
3. Answer aloud. Your answer ends when you stop for 4 seconds, or when you press
   **I'm done**. You can say "Sorry, could you repeat that?"
4. In the report, read what to change first, then press **Try this answer again**.

Better answers use only facts from your answers, resume and stories. A "…" marks a
place where you should add your own fact. Always check that an answer is true
before you use it.

## Keep a daily habit

1. Open **Today** to see three quests: speak for 3 minutes, finish 5 puzzles, and
   one that changes every day.
2. A day counts for your streak when you speak, or finish a set of 5 puzzles. You
   can miss one day in any 7.
3. A puzzle you miss comes back the next day, then 3 and 7 days after you get it
   right.
4. At the end of a report, **Practise these mistakes as puzzles** uses only that
   talk or interview.
5. Add your interview date in **Profile > My goal**. Today then says how many
   practice interviews to do, and when to rest.

New puzzles about your mistakes are written by Gemini. Two models then solve each
one without seeing the answer, and it is used only if both agree. You get points
for speaking and practising, never for perfect grammar.

## Free limits

- Gemini: the best models answer about 20 requests a day each. After that the app
  uses lighter ones, so reports can be a little less careful.
- Azure: 5 hours of pronunciation checks a month. In interviews, only the first
  answer to each question is checked.

## S and SH practice (optional)

Open it from **Settings**. A day has 8 short drills. A missed phrase returns the
next day, then 3 and 7 days later once you say it clearly.

## Take the sound test (optional)

1. Use a quiet room. Headphones make S and SH easier to hear.
2. Press **Record** and say the word once.
3. Listen, then choose the sound you **hear**, not the one you meant to say.
   If you can't decide, ask a friend who speaks clearly.
4. After 30 words, read the result and press **Download results**.

Azure passes when it is correct at least 85% of the time and marks no more than
10% of clear words as wrong. If it fails, the backup check may be used instead.

## Where your data goes

- Sound test recordings stay in this browser. Trainer recordings are kept only
  until the next phrase.
- Without an account, trainer progress is saved in this browser only.
- With an account, the database holds your name, email, sign-in records and
  progress. Google's access keys are not stored.
- Your resume is saved without your name, email, phone, links and address, as far
  as the app can find them. Check the saved text.
- Your talks, interviews, stories, saved resume, answer transcripts and mistakes are
  sent to Google Gemini as text. On its free plan, Google may use them to improve its
  products.
- What you say is sent to Deepgram, with its training option switched off.
  Azure checks your pronunciation. Recordings stay in your browser.
- **Settings > Delete my account** removes all of it.
- When Azure is connected, each recording is sent to Azure for scoring. The app
  does not save it on the server.
- The downloaded file has scores only.

## For developers

| Command | What it does |
| --- | --- |
| `npm test` | Tests scoring, reviews, puzzles, sign-in and saved progress |
| `npm run test:browser` | Runs the app in Chrome, with and without accounts |
| `npm run db:setup` | Creates or updates the database tables |
| `npm run typecheck` | Checks types |
| `npm run lint` | Checks code style |

| Path | Purpose |
| --- | --- |
| `src/lib/words.ts` | Word pairs and reading order |
| `src/lib/drills.ts` | Trainer phrases and sentences, with S and SH marked |
| `src/lib/review.ts` | Daily session and review dates |
| `src/lib/speech/classify.ts` | Turns Azure scores into clear, swapped or unsure |
| `src/lib/speech/gate.ts` | Pass and fail rules |
| `src/lib/speech/hiss.ts` | Backup check that runs in the browser |
| `src/lib/speech/azure.ts` | The only file that talks to Azure |
| `src/app/api/drills/[id]/score` | Scoring route for words, phrases and sentences |
| `src/app/api/drills/[id]/audio` | Model voice |
| `src/components/sound-trainer` | The trainer page |
| `src/components/sound-test` | The test page |
| `src/lib/accounts` | Settings, Google sign-in and the current user |
| `src/lib/speech/metrics.ts` | Counts pace, pauses, fillers and repeats |
| `src/lib/talk`, `src/lib/ai/talk.ts` | Topics, saving talks, and the partner's rules |
| `src/lib/ai/report.ts`, `src/lib/talk/report.ts` | Finds and marks mistakes, and works out levels |
| `src/lib/ai/lesson.ts` | The mentor's lesson |
| `src/components/talk` | The conversation screen and report |
| `src/lib/interview/plan.ts` | Interviewers, question planning and the rules for follow-ups |
| `src/lib/interview/store.ts` | Saves interviews, new tries and rounds |
| `src/lib/ai/interview.ts`, `src/lib/ai/review-answers.ts` | The interviewer, and feedback with a fact check |
| `src/components/interview` | The interview room, rounds and stories |
| `src/lib/quests` | Quests, streak, points and badges, worked out from each day |
| `src/lib/interview/countdown.ts`, `src/lib/today-store.ts` | Days until the interview, and what to do now |
| `src/lib/trends.ts`, `src/lib/trends-store.ts` | Speaking numbers over time, and what to work on next |
| `src/components/look`, `src/app/globals.css` | The drawing, colours, typefaces and page tops |
| `src/lib/activity.ts` | Counts what was done on each day |
| `src/lib/puzzles` | Puzzles for everyone, puzzles from mistakes, and how a set is chosen |
| `src/lib/ai/write-puzzles.ts` | Writes new puzzles and checks them |
| `src/lib/baseline.ts`, `src/lib/baseline-store.ts` | Baseline steps, measures and saving |
| `src/lib/ai` | Gemini requests, with every reply checked |
| `src/lib/contacts.ts` | Removes contact details from a resume |
| `src/lib/progress.ts` | Reads and saves progress in the database |
| `prisma/schema.prisma` | The database tables |
| `src/app/(site)`, `src/app/(practice)` | Public pages, and pages that need sign-in |

The tests need Node 22 or newer. They use their own temporary Postgres and
stand-ins for the outside services, so they never touch your data.

The Azure routes need sign-in once accounts are on. Online, they stay off until
then, so nobody else can use your Azure allowance.
