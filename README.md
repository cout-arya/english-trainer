# Interview English coach

A website for practising spoken English for job interviews. This version has
two parts of the build plan:

- **Sound trainer** (http://localhost:3000): daily S and SH practice in phrases
  and interview sentences.
- **Sound test** (http://localhost:3000/sound-test): stage 0, which checks
  whether speech scoring can tell S from SH in your voice.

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
- Trainer progress is saved in this browser. Clearing browser data deletes it.
- When Azure is connected, each recording is sent to Azure for scoring. The app
  does not save it on the server.
- The downloaded file has scores only.

## For developers

| Command | What it does |
| --- | --- |
| `npm test` | Tests the scoring rules, hiss measurement and WAV files |
| `npm run test:browser` | Runs the full journey in Chrome with a recorded voice |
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

`npm test` needs Node 22 or newer.

Both Azure routes are switched off on Vercel until sign-in is added, so nobody
else can use your Azure allowance.
