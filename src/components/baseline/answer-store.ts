import { clear, createStore, get, set } from "idb-keyval";

/* Recordings of talks and test answers stay in this browser. The account has only text. */
const store = () => createStore("answers", "recordings");

/** Saving can fail when the browser is full. The transcript is already safe. */
export const keepAnswer = (attemptId: string, speech: Blob) =>
  set(attemptId, speech, store()).catch(() => {});

/** `undefined` when the answer was recorded on another device. */
export const readAnswer = (id: string) => get<Blob>(id, store()).catch(() => undefined);

export const deleteAnswers = () => clear(store());
