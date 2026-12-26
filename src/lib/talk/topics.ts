export type Topic = {
  id: string;
  name: string;
  hint: string;
  /** Ways to open the talk. Each has two ways to begin an answer. */
  openers: { text: string; starters: [string, string] }[];
};

/** Things anyone can talk about with basic English. The first is the main one. */
export const TOPICS: Topic[] = [
  {
    id: "day",
    name: "My day",
    hint: "What you did, ate or felt today",
    openers: [
      { text: "Hi! It's nice to talk to you. How is your day going?", starters: ["My day is going…", "Today I…"] },
      { text: "Hello! What did you do this morning?", starters: ["This morning I…", "I woke up and…"] },
      { text: "Hi there! What was the best part of your day?", starters: ["The best part was…", "I enjoyed…"] },
    ],
  },
  {
    id: "food",
    name: "Food",
    hint: "Meals, cooking and favourite places",
    openers: [
      { text: "Hi! Let's talk about food. What did you eat today?", starters: ["Today I ate…", "For lunch I had…"] },
      { text: "Hello! Which food can you eat every day?", starters: ["I can eat…", "My favourite food is…"] },
    ],
  },
  {
    id: "people",
    name: "Family and friends",
    hint: "The people you spend time with",
    openers: [
      { text: "Hi! Tell me about a friend you like to spend time with.", starters: ["My friend's name is…", "We usually…"] },
      { text: "Hello! Who do you talk to the most at home?", starters: ["I talk the most to…", "At home I…"] },
    ],
  },
  {
    id: "weekend",
    name: "Weekend",
    hint: "Plans, rest and going out",
    openers: [
      { text: "Hi! What do you usually do at the weekend?", starters: ["At the weekend I…", "I usually…"] },
      { text: "Hello! Do you have any plans for this weekend?", starters: ["Yes, I am going to…", "No, I want to…"] },
    ],
  },
  {
    id: "fun",
    name: "Films, music and games",
    hint: "What you watch, hear and play",
    openers: [
      { text: "Hi! Which film or show did you enjoy recently?", starters: ["I enjoyed…", "It is about…"] },
      { text: "Hello! What kind of music do you like?", starters: ["I like…", "I listen to music when…"] },
    ],
  },
  {
    id: "place",
    name: "My city",
    hint: "Where you live and places you like",
    openers: [
      { text: "Hi! Tell me about the place where you live.", starters: ["I live in…", "My city is…"] },
      { text: "Hello! Which place near you should I visit?", starters: ["You should visit…", "It is famous for…"] },
    ],
  },
  {
    id: "work",
    name: "Work and study",
    hint: "College, classes, work and learning",
    openers: [
      { text: "Hi! What are you studying or working on these days?", starters: ["I am studying…", "These days I…"] },
      { text: "Hello! What is one thing you learned this week?", starters: ["This week I learned…", "I learned how to…"] },
    ],
  },
  {
    id: "dreams",
    name: "Hopes and plans",
    hint: "Travel, goals and the future",
    openers: [
      { text: "Hi! If you could travel anywhere, where would you go?", starters: ["I would go to…", "I want to see…"] },
      { text: "Hello! What is one thing you want to do this year?", starters: ["This year I want to…", "My goal is to…"] },
    ],
  },
];

export const findTopic = (id: string) => TOPICS.find((topic) => topic.id === id);

export type Partner = { id: string; name: string; voice: string };

export const PARTNERS: Partner[] = [
  { id: "anu", name: "Anu", voice: "en-IN-NeerjaNeural" },
  { id: "dev", name: "Dev", voice: "en-IN-PrabhatNeural" },
];

export const findPartner = (id: string) => PARTNERS.find((partner) => partner.id === id) ?? PARTNERS[0];

export type TalkTurn = {
  id: string;
  speaker: "partner" | "learner";
  text: string;
  starters: string[];
  speechMs: number;
  words: number;
  /** The planned question it belongs to. `null` in an everyday talk. */
  question: number | null;
};

/** Longest single answer. Long answers are good practice, so this is generous. */
export const TURN_MS = 120_000;
/** After this many answers the partner brings the talk to a friendly end. */
export const MAX_ANSWERS = 25;
