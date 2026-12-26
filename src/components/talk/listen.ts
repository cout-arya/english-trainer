/** Silence after speech that means the learner has finished. Kept long on purpose. */
const SILENCE_MS = 3000;
/** Quiet time after which a reply is prepared, in case the learner has finished. */
const PAUSE_MS = 1000;
/** Each pause costs a little of the free allowance, so a slow answer has a limit. */
const MAX_PAUSES = 4;
const CHECK_MS = 100;
/** Time without speech before help is offered. */
const STUCK_MS = 7000;

/**
 * Watches the microphone level. Calls `onDone` after a long silence that follows
 * speech, and `onStuck` once if nothing is said. `onPause` comes earlier than
 * `onDone`, and `onResume` follows it if even a faint voice is heard again.
 * Returns a function to stop.
 */
export function watchForSilence(
  analyser: AnalyserNode,
  { onDone, onStuck, onPause, onResume }: Record<"onDone" | "onStuck" | "onPause" | "onResume", () => void>,
  silenceMs = SILENCE_MS,
): () => void {
  const samples = new Float32Array(analyser.fftSize);
  // The quietest level so far stands for the noise of the room.
  let quietest = Infinity;
  let spokenMs = 0;
  let silentMs = 0;
  let stuck = false;
  let quietMs = 0;
  let faint = 0;
  let paused = false;
  let pauses = 0;
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
    // An all-zero reading means the microphone is still starting.
    if (level > 0) quietest = Math.min(quietest, level);
    if (level > Math.max(0.01, quietest * 3)) {
      spokenMs += CHECK_MS;
      silentMs = 0;
    } else {
      silentMs += CHECK_MS;
    }
    const hasSpoken = spokenMs >= 400;
    // Stricter than above, so that a reply never misses softly spoken words.
    // One faint reading can be a click or a breath. Two in a row may be speech.
    faint = level > Math.max(0.005, quietest * 2) ? faint + 1 : 0;
    quietMs = silentMs === 0 || faint >= 2 ? 0 : quietMs + CHECK_MS;
    if (paused && quietMs === 0) {
      paused = false;
      onResume();
    } else if (!paused && hasSpoken && quietMs >= PAUSE_MS && pauses < MAX_PAUSES) {
      paused = true;
      pauses++;
      onPause();
    }
    if (!hasSpoken && !stuck && silentMs >= STUCK_MS) {
      stuck = true;
      onStuck();
    }
    if (hasSpoken && silentMs >= silenceMs) {
      clearInterval(timer);
      onDone();
    }
  }, CHECK_MS);
  return () => clearInterval(timer);
}
