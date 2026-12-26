import type { Day } from "@/lib/review";
import { dayNumber } from "./days";

type Kind = "verb" | "describing" | "joining" | "thing";

export type UsefulWord = {
  word: string;
  kind: Kind;
  meaning: string;
  example: string;
  /** Every form that counts as using the word. */
  forms: string[];
};

const verb = (word: string, meaning: string, example: string, ...forms: string[]): UsefulWord => ({
  word, kind: "verb", meaning, example, forms: [word, ...forms],
});
const other = (kind: Kind) => (word: string, meaning: string, example: string, ...forms: string[]): UsefulWord => ({
  word, kind, meaning, example, forms: [word, ...forms],
});
const describing = other("describing");
const joining = other("joining");
const thing = other("thing");

/** Words that help in everyday talk and in interviews. The order is the order of the days. */
export const WORDS: UsefulWord[] = [
  verb("manage", "to succeed in doing something difficult", "I managed to finish my work before lunch.", "manages", "managed", "managing"),
  describing("confident", "sure that you can do something well", "I feel confident when I practise.", "confidently"),
  joining("although", "used to join two facts when the second is a surprise", "Although it was raining, we went out."),
  thing("habit", "something you do often, almost without thinking", "Reading at night is a good habit.", "habits"),
  verb("improve", "to become better, or to make something better", "I want to improve my cooking.", "improves", "improved", "improving"),
  describing("convenient", "easy to use or easy to reach", "The bus stop is convenient for me.", "conveniently"),
  joining("eventually", "in the end, after a long time", "We waited for an hour, and eventually the train came."),
  thing("opportunity", "a chance to do something good", "It was a great opportunity to learn.", "opportunities"),
  verb("avoid", "to keep away from something", "I avoid spicy food at night.", "avoids", "avoided", "avoiding"),
  describing("exhausted", "very tired", "After the match I was exhausted."),
  joining("instead", "in place of something else", "I didn't take the bus. I walked instead."),
  thing("deadline", "the last day or time to finish something", "The deadline for the project is Friday.", "deadlines"),
  verb("prefer", "to like one thing more than another", "I prefer tea to coffee.", "prefers", "preferred", "preferring"),
  describing("grateful", "feeling thankful", "I am grateful for my parents' help.", "gratefully"),
  joining("especially", "more than all the others", "I like fruit, especially mangoes."),
  thing("advice", "an idea someone gives you about what to do", "My uncle gave me good advice."),
  verb("suggest", "to give an idea for others to think about", "My friend suggested a new restaurant.", "suggests", "suggested", "suggesting"),
  describing("familiar", "known to you, because you have seen or heard it before", "This song sounds familiar."),
  joining("recently", "not long ago", "I recently started learning guitar."),
  thing("progress", "getting closer to finishing or getting better", "I can see my progress every week."),
  verb("explain", "to make something easy to understand", "She explained the rules to me.", "explains", "explained", "explaining"),
  describing("nervous", "worried about something that is going to happen", "I was nervous before the exam.", "nervously"),
  joining("unless", "except if", "I will come unless it rains."),
  thing("solution", "a way to end a problem", "We found a simple solution.", "solutions"),
  verb("remind", "to help someone remember something", "Please remind me to call the bank.", "reminds", "reminded", "reminding"),
  describing("reliable", "always working well, so that you can trust it", "My old bike is still reliable.", "reliably"),
  joining("probably", "very likely", "I will probably stay at home on Sunday."),
  thing("priority", "the thing that must be done before others", "My health is my priority now.", "priorities"),
  verb("expect", "to think that something will happen", "I didn't expect so many people.", "expects", "expected", "expecting"),
  describing("curious", "wanting to know more", "I was curious about how it works.", "curiously"),
  joining("meanwhile", "at the same time as something else", "I cooked. Meanwhile, my brother cleaned the room."),
  thing("budget", "the money you plan to spend", "The trip was within our budget.", "budgets"),
  verb("encourage", "to give someone hope so that they try", "My teacher encouraged me to speak.", "encourages", "encouraged", "encouraging"),
  describing("patient", "able to wait or listen calmly", "You need to be patient with children.", "patiently"),
  joining("suddenly", "quickly, when nobody expected it", "Suddenly the lights went off."),
  thing("experience", "what you have done and learned from it", "It was my first experience of living alone.", "experiences"),
  verb("borrow", "to take something and give it back later", "I borrowed an umbrella from my friend.", "borrows", "borrowed", "borrowing"),
  describing("available", "free to talk, or ready to be used", "Are you available tomorrow morning?"),
  joining("usually", "on most days or most times", "I usually wake up at seven."),
  thing("goal", "something you want to reach", "My goal is to speak without fear.", "goals"),
  verb("compare", "to look at how two things are the same or different", "I compared the two phones before buying one.", "compares", "compared", "comparing"),
  describing("flexible", "able to change easily when plans change", "My working hours are flexible."),
  joining("fortunately", "used when something good happened by luck", "Fortunately, nobody was hurt."),
  thing("challenge", "something difficult that tests you", "Living in a new city was a challenge.", "challenges"),
  verb("postpone", "to move something to a later time", "They postponed the exam to Monday.", "postpones", "postponed", "postponing"),
  describing("responsible", "having the job of taking care of something", "I was responsible for the food.", "responsibly"),
  joining("otherwise", "or else, if that does not happen", "Leave now, otherwise you will be late."),
  thing("memory", "something you remember from the past", "That trip is my best memory.", "memories"),
];

/** The word for a day. It changes every second day, which is how often it is asked for. */
export const wordFor = (day: Day): UsefulWord => WORDS[Math.floor(dayNumber(day) / 2) % WORDS.length];

/** Finds any form of the word in a sentence. Read by the database. */
export const wordPattern = ({ forms }: UsefulWord) => `\\m(${forms.join("|")})\\M`;
