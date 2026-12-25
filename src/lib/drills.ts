import type { Sound } from "@/lib/words";

export type DrillLevel = "phrase" | "sentence";

/** One piece of a drill's text. `sound` is set on the letters being trained. */
export type Piece = { text: string; sound?: Sound };

export type DrillWord = {
  pieces: Piece[];
  /** The word in lower case with letters only, to match Azure's words. */
  key: string;
  /** Every S and SH in the word, in the order they are spoken. */
  sounds: Sound[];
};

export type Drill = {
  id: string;
  level: DrillLevel;
  text: string;
  words: DrillWord[];
};

/*
 * {braces} mark letters said as S and [brackets] mark letters said as SH.
 * Every S and SH must be marked. An S said as Z, as in "was", is not marked.
 *
 * Avoid an S directly before an SH ("this shift") and avoid "str": fluent
 * speakers blend those, so scoring them would teach the wrong habit.
 */
const PHRASES = [
  "a {s}y{s}tem [sh]utdown",
  "{s}e[ssi]on {s}torage",
  "[sh]e {s}ells {s}olu[ti]ons",
  "a [sh]ared {s}erver",
  "a [sh]ort {s}ummary",
  "[sh]ip the {s}oftware",
  "a {s}imple {s}olu[ti]on",
  "ca[che] the re{s}pon{se}",
  "the {s}ame produc[ti]on i[ss]ue",
  "{s}end a pu[sh] notifica[ti]on",
  "{s}ave the [sh]opping cart",
  "a [sh]ell {s}cript",
  "a {s}ingle [sh]ift",
  "pu[sh] to the {s}erver",
  "[sh]ow the {s}tatu{s}",
  "a ma[ch]ine {s}etting",
  "a {s}pe[ci]al ca{se}",
  "fini[sh] the ta{s}k",
  "encryp[ti]on and {s}afety",
  "publi[sh] the {s}ite",
  "{s}olve the permi[ssi]on error",
  "a {s}o[ci]al media app",
  "[sh]are your {s}creen",
  "an authentica[ti]on {s}ervi{ce}",
];

const SENTENCES = [
  "I [sh]ould {s}ay the main i[ss]ue was {s}e[ssi]on [sh]aring.",
  "[Sh]e a{s}ked me to {s}olve a produc[ti]on i[ss]ue.",
  "My {s}olu[ti]on made the {s}earch page load fa{s}ter.",
  "I {s}tarted with a [sh]ort {s}ummary of the problem.",
  "We [sh]ipped the new {s}y{s}tem in {s}i{x} week{s}.",
  "I [sh]ared my {s}creen and [sh]owed the te{s}t result.",
  "The applica[ti]on keeps the {s}e[ssi]on on the {s}erver.",
  "I [sh]ould have a{s}ked more about the {s}cope.",
  "I {s}ugge{s}ted a {s}impler way to ca[che] the data.",
  "The ma[ch]ine learning model found the {s}ame pattern.",
  "I fini[sh]ed the migra[ti]on without {s}topping the app.",
  "I take re{s}pon{s}ibility and own the {s}olu[ti]on.",
];

/* Kept out of the trainer, so the baseline measures sounds nobody has practised. */
const BASELINE_PHRASES = [
  "a {s}ecure pa{ss}word [sh]eet",
  "[sh]e {s}aved the {s}creen[sh]ot",
  "di{s}cu{ss} the [sh]ift plan",
  "a per{s}onal {s}olu[ti]on",
  "refre[sh] the {s}e[ssi]on li{s}t",
  "a[ss]ure the cu{s}tomer {s}ervi{ce}",
];

function parseWord(source: string): DrillWord {
  const pieces: Piece[] = source
    .split(/(\{[^}]+\}|\[[^\]]+\])/)
    .filter(Boolean)
    .map((part) =>
      part[0] === "{"
        ? { text: part.slice(1, -1), sound: "s" as const }
        : part[0] === "["
          ? { text: part.slice(1, -1), sound: "sh" as const }
          : { text: part },
    );
  return {
    pieces,
    key: wordKey(pieces.map((p) => p.text).join("")),
    sounds: pieces.flatMap((p) => p.sound ?? []),
  };
}

export const wordKey = (word: string) => word.toLowerCase().replace(/[^a-z]/g, "");

const build = (level: DrillLevel, sources: string[], group: string = level): Drill[] =>
  sources.map((source) => {
    const words = source.split(" ").map(parseWord);
    const text = source.replace(/[{}[\]]/g, "");
    // Taken from the text, so saved progress survives a change of order.
    const id = `${group}-${text.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "")}`;
    return { id, level, text, words };
  });

/** Practice order: phrases first, then full sentences. */
export const DRILLS: Drill[] = [
  ...build("phrase", PHRASES),
  ...build("sentence", SENTENCES),
];

/** 6 phrases with 21 S and SH sounds, used only in the baseline test. */
export const BASELINE_DRILLS: Drill[] = build("phrase", BASELINE_PHRASES, "baseline");

const byId = new Map(DRILLS.map((drill) => [drill.id, drill]));

export const findDrill = (id: string): Drill | undefined => byId.get(id);

/** Longest recording allowed for each level. The learner can stop earlier. */
export const DRILL_MS: Record<DrillLevel, number> = { phrase: 5000, sentence: 8000 };
