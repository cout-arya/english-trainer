import type { Sound } from "@/lib/words";

/**
 * S and SH are both hisses. S sits higher in pitch, SH sits lower. This file
 * measures that height on the learner's own device. It is a backup check, and
 * works without any outside service.
 */

/** Range drawn on screen and used for the measurement, in Hz. */
export const HISS_RANGE = { low: 2000, high: 10000 };

const FRAME = 1024;

/** In-place radix-2 FFT. Lengths must be a power of two. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(angle * k);
        const s = Math.sin(angle * k);
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * c - im[b] * s;
        const ti = re[b] * s + im[b] * c;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
}

/**
 * Returns the centre of the longest hiss in the recording, in Hz, or `null`
 * when there is no clear hiss.
 */
export function measureHiss(
  samples: Float32Array,
  sampleRate: number,
): number | null {
  const hop = Math.round(sampleRate * 0.005);
  const binHz = sampleRate / FRAME;
  const highBin = Math.min(FRAME / 2, Math.floor(HISS_RANGE.high / binHz));
  const lowBin = Math.ceil(HISS_RANGE.low / binHz);
  const floorBin = Math.ceil(100 / binHz);

  const frames: { power: Float64Array; hiss: number; share: number }[] = [];
  for (let start = 0; start + FRAME <= samples.length; start += hop) {
    const re = new Float64Array(FRAME);
    const im = new Float64Array(FRAME);
    for (let i = 0; i < FRAME; i++) {
      const window = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME - 1));
      re[i] = samples[start + i] * window;
    }
    fft(re, im);
    const power = new Float64Array(highBin);
    let hiss = 0;
    let all = 0;
    for (let bin = floorBin; bin < highBin; bin++) {
      power[bin] = re[bin] ** 2 + im[bin] ** 2;
      all += power[bin];
      if (bin >= lowBin) hiss += power[bin];
    }
    frames.push({ power, hiss, share: all > 0 ? hiss / all : 0 });
  }

  // A hiss frame has most of its energy up high and is not far below the
  // loudest hiss in the recording.
  const loudest = frames.reduce(
    (max, f) => (f.share > 0.6 ? Math.max(max, f.hiss) : max),
    0,
  );
  if (loudest < 1e-3) return null;
  const isHiss = frames.map((f) => f.share > 0.6 && f.hiss > loudest * 0.05);

  let best = { start: 0, length: 0 };
  let runStart = 0;
  for (let i = 0; i <= isHiss.length; i++) {
    if (isHiss[i]) continue;
    if (i - runStart > best.length) best = { start: runStart, length: i - runStart };
    runStart = i + 1;
  }
  if (best.length < 6) return null;

  let weighted = 0;
  let sum = 0;
  for (const frame of frames.slice(best.start, best.start + best.length)) {
    for (let bin = lowBin; bin < highBin; bin++) {
      weighted += frame.power[bin] * bin * binHz;
      sum += frame.power[bin];
    }
  }
  return Math.round(weighted / sum);
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The height that best splits this speaker's S from their SH. */
export function splitPoint(
  items: { hz: number; heard: Sound }[],
): number | null {
  const s = items.filter((i) => i.heard === "s").map((i) => i.hz);
  const sh = items.filter((i) => i.heard === "sh").map((i) => i.hz);
  if (s.length < 3 || sh.length < 3) return null;
  return (median(s) + median(sh)) / 2;
}

/**
 * Tests the backup check fairly: each recording is judged with a split point
 * worked out from all the other recordings.
 */
export function testBackupCheck(items: { hz: number; heard: Sound }[]) {
  let correct = 0;
  let total = 0;
  items.forEach((item, index) => {
    const split = splitPoint(items.filter((_, i) => i !== index));
    if (split === null) return;
    total++;
    if ((item.hz >= split ? "s" : "sh") === item.heard) correct++;
  });
  return { correct, total };
}
