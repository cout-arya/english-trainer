/** How fast the app speaks, compared with each voice's own normal speed. */
export const VOICE_RATE = "+6%";
/** Single words are said slowly, so that the learner can copy every sound. */
export const WORD_RATE = "-8%";

export const VOICE_KINDS = ["turn", "correction", "natural", "lesson", "word", "stronger", "rounds", "story", "puzzle"] as const;
export type VoiceKind = (typeof VOICE_KINDS)[number];

export const rateFor = (kind: VoiceKind) => (kind === "word" ? WORD_RATE : VOICE_RATE);

/**
 * Where the browser gets a voice. The speed is part of the address, so a copy
 * kept from before a change of speed is never played.
 */
export const voiceUrl = (kind: VoiceKind, id: string) =>
  `/api/voice/${kind}/${id}?rate=${encodeURIComponent(rateFor(kind))}`;
