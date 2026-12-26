import { measureHiss } from "@/lib/speech/hiss";
import { encodeWav, WAV_RATE } from "@/lib/speech/wav";

const WORD_MS = 2200;

export class RecorderError extends Error {}

let open: { stream: MediaStream; context: AudioContext; analyser: AnalyserNode } | null = null;

/** Opens the microphone once and keeps it ready until `closeMicrophone`. */
export async function openMicrophone() {
  if (open?.stream.getAudioTracks()[0]?.readyState === "live") {
    await open.context.resume();
    return open;
  }
  closeMicrophone();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    throw new RecorderError(
      "This browser can't record here. Open http://localhost:3000 in Chrome or Edge.",
    );
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        // These clean-up filters treat S and SH as noise and damage them.
        noiseSuppression: false,
        echoCancellation: false,
        autoGainControl: false,
      },
    });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError") {
      throw new RecorderError(
        "The microphone is blocked. Click the icon beside the address bar, allow the microphone, then try again.",
      );
    }
    if (name === "NotFoundError") {
      throw new RecorderError("No microphone was found. Connect one, then try again.");
    }
    throw new RecorderError(
      "The microphone could not start. Close other apps that may be using it, then try again.",
    );
  }
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.5;
  context.createMediaStreamSource(stream).connect(analyser);
  open = { stream, context, analyser };
  return open;
}

export function closeMicrophone() {
  open?.stream.getTracks().forEach((track) => track.stop());
  void open?.context.close();
  open = null;
}

/**
 * Records for up to `maxMs` and returns the clip ready for scoring sounds.
 * Aborting `stop` ends the recording early and keeps what was said.
 */
export async function recordClip(maxMs = WORD_MS, stop?: AbortSignal) {
  const { audio, samples } = await record(maxMs, stop, 128_000);
  return {
    wav: await toWav(audio),
    /** Uses the full recording, because S reaches above 8 kHz. Slow for long clips. */
    hissHz: () => measureHiss(samples, audio.sampleRate),
  };
}

/** Converts a recording to the plain format that sound scoring needs. */
async function toWav(audio: AudioBuffer): Promise<ArrayBuffer> {
  const offline = new OfflineAudioContext(1, Math.ceil(audio.duration * WAV_RATE), WAV_RATE);
  const source = offline.createBufferSource();
  source.buffer = audio;
  source.connect(offline.destination);
  source.start();
  const resampled = await offline.startRendering();
  return encodeWav(resampled.getChannelData(0));
}

/** `file` is small and quick to send. `wav` makes the larger format when needed. */
export type Speech = {
  file: Blob;
  wav: () => Promise<ArrayBuffer>;
  /** Names a reply that is already being prepared for exactly this answer. */
  early?: string;
};

/**
 * Records speech for a transcript. The file is about ten times smaller than a
 * WAV, so it uploads quickly, and the words come out the same.
 */
export async function recordSpeech(
  maxMs: number,
  stop?: AbortSignal,
  /** Gets a function that returns the recording so far. */
  onStart?: (soFar: () => Promise<Blob>) => void,
): Promise<Speech> {
  const { file, audio } = await record(maxMs, stop, 32_000, onStart);
  return { file, wav: () => toWav(audio) };
}

async function record(
  maxMs: number,
  stop: AbortSignal | undefined,
  audioBitsPerSecond: number,
  onStart?: (soFar: () => Promise<Blob>) => void,
) {
  const { stream, context } = await openMicrophone();
  const recorder = new MediaRecorder(stream, { audioBitsPerSecond });
  const chunks: Blob[] = [];
  const done = new Promise<void>((resolve, reject) => {
    recorder.addEventListener("dataavailable", (event) => chunks.push(event.data));
    recorder.onstop = () => resolve();
    recorder.onerror = () =>
      reject(new RecorderError("Recording stopped early. Try again."));
  });
  recorder.start();
  onStart?.(
    () =>
      new Promise((resolve) => {
        recorder.addEventListener(
          "dataavailable",
          () => resolve(new Blob(chunks, { type: recorder.mimeType })),
          { once: true },
        );
        recorder.requestData();
      }),
  );
  const finish = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  const timer = setTimeout(finish, maxMs);
  stop?.addEventListener("abort", finish, { once: true });
  if (stop?.aborted) finish();
  try {
    await done;
  } finally {
    clearTimeout(timer);
  }

  const file = new Blob(chunks, { type: recorder.mimeType });
  let audio: AudioBuffer;
  try {
    audio = await context.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new RecorderError("The recording was empty. Try again.");
  }

  const samples = audio.getChannelData(0);
  const peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);
  if (peak < 0.02) {
    throw new RecorderError(
      "That was too quiet to use. Move closer to the microphone and say it again.",
    );
  }

  return { file, audio, samples };
}
