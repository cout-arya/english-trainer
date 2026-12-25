/** Silence after speech that means the learner has finished. Kept long on purpose. */
const SILENCE_MS = 3000;
const CHECK_MS = 100;
/** Time without speech before help is offered. */
const STUCK_MS = 7000;

/**
 * Watches the microphone level. Calls `onDone` after a long silence that follows
 * speech, and `onStuck` once if nothing is said. Returns a function to stop.
 */
export function watchForSilence(
  analyser: AnalyserNode,
  { onDone, onStuck }: { onDone: () => void; onStuck: () => void },
): () => void {
  const samples = new Float32Array(analyser.fftSize);
  // The quietest level so far stands for the noise of the room.
  let quietest = Infinity;
  let spokenMs = 0;
  let silentMs = 0;
  let stuck = false;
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
    if (!hasSpoken && !stuck && silentMs >= STUCK_MS) {
      stuck = true;
      onStuck();
    }
    if (hasSpoken && silentMs >= SILENCE_MS) {
      clearInterval(timer);
      onDone();
    }
  }, CHECK_MS);
  return () => clearInterval(timer);
}
