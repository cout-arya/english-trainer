import { createStore, get, update } from "idb-keyval";
import { EMPTY, type Progress } from "@/lib/review";

/* Kept in this browser until the database is added. */
const store = () => createStore("sound-trainer", "progress");
const KEY = "progress";

export const loadProgress = async (): Promise<Progress> =>
  (await get<Progress>(KEY, store())) ?? EMPTY;

/** Reads and writes in one step, so two open tabs cannot undo each other. */
export async function changeProgress(
  change: (progress: Progress) => Progress,
): Promise<Progress> {
  let next = EMPTY;
  await update<Progress>(KEY, (saved) => (next = change(saved ?? EMPTY)), store());
  return next;
}
