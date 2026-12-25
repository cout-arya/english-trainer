import { describe, expect, it } from "vitest";
import { measureHiss, splitPoint, testBackupCheck } from "@/lib/speech/hiss";
import { encodeWav, isAppWav, recordingType } from "@/lib/speech/wav";

const RATE = 48000;

/** A vowel-like tone with a hiss in front, like "sip" or "ship". */
function syllable(centreHz: number) {
  const samples = new Float32Array(RATE);
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const w = (2 * Math.PI * centreHz) / RATE;
  const r = 0.93;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / RATE;
    if (t > 0.2 && t < 0.36) {
      const y = noise() * 0.05 + 2 * r * Math.cos(w) * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      samples[i] = y;
    } else if (t >= 0.36 && t < 0.6) {
      samples[i] = 0.4 * Math.sin(2 * Math.PI * 150 * t) + 0.2 * Math.sin(2 * Math.PI * 600 * t);
    }
  }
  return samples;
}

describe("hiss height", () => {
  it("puts an S-like hiss above an SH-like hiss", () => {
    const s = measureHiss(syllable(7000), RATE)!;
    const sh = measureHiss(syllable(3500), RATE)!;
    expect(s).toBeGreaterThan(6000);
    expect(sh).toBeLessThan(4800);
  });
  it("finds no hiss in silence or in a vowel", () => {
    expect(measureHiss(new Float32Array(RATE), RATE)).toBeNull();
    const vowel = Float32Array.from({ length: RATE }, (_, i) => 0.4 * Math.sin((2 * Math.PI * 200 * i) / RATE));
    expect(measureHiss(vowel, RATE)).toBeNull();
  });
});

describe("backup check", () => {
  const set = (hz: number[], heard: "s" | "sh") => hz.map((h) => ({ hz: h, heard }));
  it("needs three of each sound", () => {
    expect(splitPoint([...set([7000, 7100], "s"), ...set([3000, 3100, 3200], "sh")])).toBeNull();
  });
  it("counts a recording on the wrong side as wrong", () => {
    const items = [...set([7000, 7200, 6900, 7100, 3300], "s"), ...set([3400, 3600, 3500, 3700, 3300], "sh")];
    expect(testBackupCheck(items)).toEqual({ correct: 9, total: 10 });
  });
});

describe("WAV files", () => {
  it("writes the format the server accepts", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2]));
    expect(wav.byteLength).toBe(52);
    expect(isAppWav(wav)).toBe(true);
    expect([...new Int16Array(wav, 44)]).toEqual([0, 32767, -32768, 32767]);
  });
  it("knows browser recordings from other files", () => {
    const file = (start: number[] | string) => {
      const bytes = new Uint8Array(200);
      bytes.set(typeof start === "string" ? [...start].map((c) => c.charCodeAt(0)) : start);
      return recordingType(bytes.buffer);
    };
    expect([file([0x1a, 0x45, 0xdf, 0xa3]), file("OggS"), file("\0\0\0\x20ftypiso5")]).toEqual(["audio/webm", "audio/ogg", "audio/mp4"]);
    expect([file("<!DOCTYPE html>"), file("%PDF-1.7"), recordingType(new ArrayBuffer(4))]).toEqual([null, null, null]);
  });
  it("rejects other data and other sample rates", () => {
    expect(isAppWav(new ArrayBuffer(10))).toBe(false);
    expect(isAppWav(new ArrayBuffer(500))).toBe(false);
    expect(isAppWav(encodeWav(new Float32Array(10), 44100))).toBe(false);
  });
});
