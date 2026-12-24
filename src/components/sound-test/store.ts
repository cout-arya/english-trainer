import { clear, createStore, entries, set } from "idb-keyval";
import type { SoundScore } from "@/lib/speech/classify";
import type { Sound } from "@/lib/words";

export type Recording = {
  wav: ArrayBuffer;
  /** Pitch height of the hiss in Hz, measured on this device. */
  hissHz: number | null;
  /** What the listener heard. `null` until they choose. */
  heard: Sound | null;
  /** Azure scores, keyed by the word Azure was told to expect. */
  scores: Record<string, SoundScore>;
};

/** Keyed by the id of the word that was shown. */
export type Recordings = Record<string, Recording>;

const store = () => createStore("sound-test", "recordings");

export async function loadRecordings(): Promise<Recordings> {
  return Object.fromEntries(await entries<string, Recording>(store()));
}

export const saveRecording = (id: string, recording: Recording) =>
  set(id, recording, store());

export const deleteRecordings = () => clear(store());
