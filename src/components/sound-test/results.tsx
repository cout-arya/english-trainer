"use client";

import { classify } from "@/lib/speech/classify";
import { GATE, scoreGate, type Check } from "@/lib/speech/gate";
import { testBackupCheck } from "@/lib/speech/hiss";
import { READING_ORDER, findWord } from "@/lib/words";
import type { Recordings } from "./store";

const percent = (value: number) => `${Math.round(value * 100)}%`;

export function Results({ recordings }: { recordings: Recordings }) {
  const finished = READING_ORDER.filter((word) => recordings[word.id]?.heard);
  const complete = finished.length === READING_ORDER.length;

  const checks: Check[] = finished.flatMap((word) => {
    const { heard, scores } = recordings[word.id];
    return Object.entries(scores).map(([expectedId, score]) => ({
      expected: findWord(expectedId)!.sound,
      heard: heard!,
      result: classify(score),
    }));
  });
  const report = scoreGate(checks);
  const allScored = complete && checks.length === READING_ORDER.length * 2;

  const backup = testBackupCheck(
    finished.flatMap((word) => {
      const { heard, hissHz } = recordings[word.id];
      return hissHz === null ? [] : [{ hz: hissHz, heard: heard! }];
    }),
  );
  const asAsked = finished.filter(
    (word) => recordings[word.id].heard === word.sound,
  ).length;

  if (!finished.length) return null;

  const verdict = !allScored
    ? "The result appears here after all 30 words are recorded and scored."
    : report.passed
      ? "Azure passed. It hears your S and SH well enough to build lessons on."
      : "Azure did not pass. Its S and SH scores are not reliable enough for your voice yet.";

  const rows: { name: string; value: string; target: string }[] = [];
  if (checks.length) {
    rows.push(
      {
        name: "Azure was correct",
        value: `${percent(report.correctRate)} (${report.correct} of ${report.total})`,
        target: `${percent(GATE.minCorrect)} or more`,
      },
      {
        name: "Clear words marked wrong",
        value: `${percent(report.falseAlarmRate)} (${report.falseAlarms} of ${report.clearSpeech})`,
        target: `${percent(GATE.maxFalseAlarms)} or less`,
      },
      { name: "Mix-ups Azure missed", value: String(report.missedSwaps), target: "For information" },
      { name: "Azure was unsure", value: String(report.unsure), target: "For information" },
    );
  }
  if (backup.total) {
    rows.push({
      name: "Backup check was correct",
      value: `${percent(backup.correct / backup.total)} (${backup.correct} of ${backup.total})`,
      target: "For information",
    });
  }
  rows.push({
    name: "You said the sound shown",
    value: `${asAsked} of ${finished.length}`,
    target: "Your starting point",
  });

  function download() {
    const data = {
      version: 1,
      recordings: finished.map((word) => {
        const { heard, hissHz, scores } = recordings[word.id];
        return { shown: word.id, heard, hissHz, scores };
      }),
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sound-test-results.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section aria-labelledby="results" className="mt-16 border-t-2 border-ink pt-8">
      <h2 id="results" className="font-display text-3xl font-semibold">
        Results
      </h2>
      <p className="mt-3 max-w-[60ch] text-lg" data-testid="verdict">
        {verdict}
      </p>
      <table className="mt-6 w-full max-w-3xl text-left">
        <thead>
          <tr className="border-b border-ink">
            <th className="py-2 pr-4">Measure</th>
            <th className="py-2 pr-4">Result</th>
            <th className="py-2">Target</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-b border-line align-top">
              <td className="py-3 pr-4">{row.name}</td>
              <td className="py-3 pr-4 font-bold">{row.value}</td>
              <td className="py-3 text-soft">{row.target}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 max-w-[65ch] text-soft">
        Each recording is checked twice: once against the word you heard and
        once against its twin. That shows whether Azure notices a mix-up.
        Unsure results do not count as correct. The backup check runs on your
        computer and uses only the height of the hiss.
      </p>
      <button type="button" onClick={download} className="btn-quiet mt-6">
        Download results
      </button>
      <p className="mt-2 text-soft">The file has scores only, not your voice.</p>
    </section>
  );
}
