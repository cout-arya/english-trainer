/*
 * Pronunciation is checked after each answer, while the talk goes on. The checks
 * live outside the page, so ending the talk does not stop the last ones. They go
 * one at a time, because the free Azure plan allows no more.
 */
let last: Promise<void> = Promise.resolve();
const lastFor = new Map<string, Promise<void>>();

export function checkSoundsLater(talkId: string, turnId: string, wav: () => Promise<ArrayBuffer>) {
  last = last.then(async () => {
    try {
      await fetch(`/api/talk/${talkId}/sounds/${turnId}`, {
        method: "POST",
        headers: { "content-type": "audio/wav" },
        body: await wav(),
      });
    } catch {
      // The report then says how many words were checked.
    }
  });
  lastFor.set(talkId, last);
}

/** Resolves when a talk's checks are done, or after `limitMs`. */
export const soundsChecked = (talkId: string, limitMs: number): Promise<void> =>
  Promise.race([
    lastFor.get(talkId) ?? Promise.resolve(),
    new Promise<void>((resolve) => setTimeout(resolve, limitMs)),
  ]);
