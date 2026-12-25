import { clear, createStore, set } from "idb-keyval";

/* Recordings of answers stay in this browser. Only transcripts are sent to the account. */
const store = () => createStore("answers", "recordings");

/** Saving can fail when the browser is full. The transcript is already safe. */
export const keepAnswer = (attemptId: string, speech: Blob) =>
  set(attemptId, speech, store()).catch(() => {});

export const deleteAnswers = () => clear(store());
