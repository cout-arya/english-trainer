export const WAV_RATE = 16000;

/** Packs mono samples into a 16-bit PCM WAV file. */
export function encodeWav(samples: Float32Array, sampleRate = WAV_RATE) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) =>
    [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));

  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => {
    const s = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  });
  return buffer;
}

/** True only for the exact format this app records: 16 kHz, mono, 16-bit. */
export function isAppWav(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength <= 44) return false;
  const view = new DataView(buffer);
  const text = (offset: number) =>
    String.fromCharCode(...new Uint8Array(buffer, offset, 4));
  return (
    text(0) === "RIFF" &&
    text(8) === "WAVE" &&
    view.getUint16(20, true) === 1 &&
    view.getUint16(22, true) === 1 &&
    view.getUint32(24, true) === WAV_RATE &&
    view.getUint16(34, true) === 16
  );
}

/**
 * The type of a recording made by a browser, from its first bytes, or `null` for
 * anything else. Chrome and Edge make WebM, Firefox Ogg and Safari MP4.
 */
export function recordingType(buffer: ArrayBuffer): string | null {
  if (buffer.byteLength < 100) return null;
  const start = new Uint8Array(buffer, 0, 12);
  const text = String.fromCharCode(...start);
  if (start[0] === 0x1a && start[1] === 0x45 && start[2] === 0xdf && start[3] === 0xa3) return "audio/webm";
  if (text.startsWith("OggS")) return "audio/ogg";
  if (text.slice(4, 8) === "ftyp") return "audio/mp4";
  return null;
}
