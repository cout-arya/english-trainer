import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { startDatabase } from "../tests/database.mjs";

/**
 * Builds the app and starts it twice for the browser tests: without accounts on
 * port 3100, and with accounts and an empty test database on port 3101.
 */
const next = "node_modules/next/dist/bin/next";
const run = (args, env) => ({ stdio: "inherit", env: { ...process.env, ...env }, args });

// Set even when empty, so that nothing is read from the owner's .env.local.
const base = {
  AZURE_SPEECH_KEY: "test", AZURE_SPEECH_REGION: "test", AZURE_VOICE_URL: "http://127.0.0.1:3199",
  DATABASE_URL: "", BETTER_AUTH_SECRET: "", BETTER_AUTH_URL: "",
  GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "", ALLOWED_EMAILS: "",
  DEEPGRAM_API_KEY: "test", DEEPGRAM_URL: "http://127.0.0.1:3199",
  GEMINI_API_KEY: "test", GEMINI_URL: "http://127.0.0.1:3199",
};

const voice = readFileSync("e2e/ship.wav");

/** Stands in for Deepgram, Gemini and the Azure voice. Every answer is 70 seconds with 2 long pauses. */
createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += request.url.startsWith("/v1/listen") ? "" : chunk;
  // The app connects ahead of time, before it has anything to ask.
  if (request.method === "HEAD") return response.end();
  if (request.url.startsWith("/cognitiveservices")) return response.end(voice);
  response.setHeader("content-type", "application/json");
  if (request.url.startsWith("/v1/listen")) {
    const words = Array.from({ length: 100 }, (_, i) => {
      const start = i * 0.66 + (i > 30 ? 2 : 0) + (i > 60 ? 2 : 0);
      return { word: i === 50 ? "um" : `word${i}`, start, end: start + 0.6 };
    });
    const transcript = "I built the payment screen for a shopping app.";
    return response.end(JSON.stringify({ results: { channels: [{ alternatives: [{ transcript, words }] }] } }));
  }
  const { properties } = JSON.parse(body).response_format.schema;
  const answer = properties.starters
    ? { reply: "That sounds useful. Who did you build it for?", starters: ["I built it for", "It was for..."] }
    : properties.reaction
    ? { next: "follow_up", reaction: "I see.", question: "What was the result?" }
    : properties.fixes
    ? {
        fixes: [
          { question: 1, title: "Say what changed", quote: "I built the payment screen", why: "The interviewer wants to know why it mattered.", instead: "People could pay in the app. In the end, …" },
          { question: 1, title: "This must never be shown", quote: "words nobody said", why: "x", instead: "x" },
        ],
        strengths: ["You said what you built."],
      }
    : properties.answers
    ? {
        answers: [...body.matchAll(/QUESTION (\d+) \(/g)].map(([, n]) => ({
          question: Number(n), covered: "partly", note: "Say what happened in the end.", stronger: "I built the payment screen for a shopping app. In the end, …",
        })),
      }
    : properties.invented
    ? { invented: [] }
    : properties.better
    ? { covered: "fully", better: ["You named the app."], next: "Add the result." }
    : properties.missing
    ? {
        title: "The payment screen", situation: "Our shopping app had no way to pay.", action: "I built the payment screen.", result: "",
        missing: "What changed after that?",
      }
    : properties.mistakes
    ? {
        mistakes: body.includes("ALREADY FOUND")
          ? [{ line: 1, said: "a shopping app", better: "an online shopping app", kind: "vocabulary", rule: "clear words", reason: "This is easier to picture." }]
          : [
              { line: 1, said: "I built the payment screen", better: "I have built the payment screen", kind: "grammar", rule: "finished work", reason: "It is finished now." },
              { line: 1, said: "words nobody said", better: "This must never be shown", kind: "grammar", rule: "x", reason: "It is invented." },
            ],
      }
    : properties.puzzles
    ? { puzzles: [{ mistake: 1, text: "Last year I ___ a small app.", answer: "built", wrong: ["build", "building"], why: "Last year is over." }] }
    : properties.results
    ? { results: [{ number: 1, correct: ["built"] }] }
    : properties.lines
    ? {
        lines: [{ line: 1, natural: "I built the payment screen for an online shopping app." }],
        strengths: ["You explained your app clearly."],
        swaps: [],
        remember: ["The learner is building a shopping app."],
      }
    : properties.parts
    ? {
        parts: ["Hello", "Finished work", "Your task"].map((title) => ({ title, text: `${title}. This is part of the lesson.` })),
        sounds: [{ word: "payment", like: "PAY-ment", tip: "Make the first part longer." }],
      }
    : properties.questions
    ? { questions: Array.from({ length: 12 }, (_, i) => ({ type: "project", text: `Test question ${i + 1} about your app?`, source: "resume", quote: "food ordering app" })) }
    : { covered: true };
  response.end(JSON.stringify({ steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(answer) }] }] }));
}).listen(3199, "127.0.0.1");

if (!process.env.SKIP_BUILD) {
  for (const args of [["node_modules/prisma/build/index.js", "generate"], [next, "build"]]) {
    const { status } = spawnSync(process.execPath, args, run(args, base));
    if (status) process.exit(status);
  }
}

const database = await startDatabase(54329);

// Lets the tests read and change the test database.
createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const { sql, values } = JSON.parse(body);
  try {
    response.end(JSON.stringify((await database.query(sql, values)).rows));
  } catch (error) {
    response.writeHead(500).end(String(error));
  }
}).listen(3198, "127.0.0.1");
const servers = [
  [3100, base],
  [3101, {
    ...base,
    DATABASE_URL: database.url,
    BETTER_AUTH_SECRET: "a-secret-used-only-by-these-tests-0123456789",
    BETTER_AUTH_URL: "http://localhost:3101",
    GOOGLE_CLIENT_ID: "test-client", GOOGLE_CLIENT_SECRET: "test-secret",
    ALLOWED_EMAILS: "asha@example.com,leela@example.com,arun@example.com,zoya@example.com,ravi@example.com,meera@example.com,kabir@example.com,noor@example.com,tara@example.com,ishan@example.com,diya@example.com,esha@example.com,farah@example.com,gita@example.com,owner@example.com,visitor@example.com",
  }],
].map(([port, env]) => {
  const args = [next, "start", "-p", String(port)];
  return spawn(process.execPath, args, run(args, env));
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    servers.forEach((server) => server.kill());
    process.exit(0);
  });
}
