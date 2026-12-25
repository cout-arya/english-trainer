# Interview English coach

A website for practising spoken English for job interviews.

- **Sound trainer** (`/sounds`): daily S and SH practice in phrases and
  interview sentences.
- **Sound test** (`/sound-test`): checks whether speech scoring can tell S from
  SH in your voice.
- **Baseline test** (`/baseline`): 6 phrases, a passage and 2 interview answers
  give five starting numbers to improve on.
- **Questions** (`/questions`): 60 starter questions, plus questions written from
  your resume and target job.
- **Profile** (`/profile`, `/welcome`): your goal, resume and job description.
- **Accounts**: Google sign-in for approved emails, with progress shared between
  your laptop and phone. Until this is set up, progress stays in the browser.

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

The baseline test and resume questions need an account and these two free keys in
`.env.local`:

1. `GEMINI_API_KEY=` from https://aistudio.google.com/apikey
2. `DEEPGRAM_API_KEY=` from https://console.deepgram.com

After an update that changes the database, run `npm run db:setup` again.

## Practise every day

1. Press **Hear it** for a model voice, if you want one.
2. Press **Record**, say the phrase once, then press **Stop**.
3. Read the result. A wavy line marks a swapped sound. A dotted line means the
   scoring was not sure, which never counts as a mistake.
4. Try a missed phrase again straight away.

A day has 8 drills. A missed phrase returns the next day, then 3 and 7 days
later once you say it clearly. Retries on the same day do not cancel the review.

## Take the test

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
- The saved resume and your answer transcripts are sent to Google Gemini. On its
  free plan, Google may use them to improve its products.
- Interview answers are sent to Deepgram, with its training option switched off.
  The recordings stay in your browser.
- **Settings > Delete my account** removes all of it.
- When Azure is connected, each recording is sent to Azure for scoring. The app
  does not save it on the server.
- The downloaded file has scores only.

## For developers

| Command | What it does |
| --- | --- |
| `npm test` | Tests scoring, reviews, sign-in and saved progress |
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
