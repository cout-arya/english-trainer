export const QUESTION_TYPES = ["hr", "behavioural", "project", "technical"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const TYPE_NAMES: Record<QuestionType, string> = {
  hr: "HR",
  behavioural: "Behavioural",
  project: "Project",
  technical: "Technical",
};

/** A simple order to follow when answering each type of question. */
export const ANSWER_FRAMES: Record<QuestionType, string[]> = {
  hr: ["Your answer in one sentence", "The reason", "A short example"],
  behavioural: ["The situation", "What you did", "The result", "What you learned"],
  project: ["The problem", "Your part", "How it worked", "The result"],
  technical: ["What it is", "How it works", "Where you used it", "One limit or choice"],
};

export type Question = {
  id: string;
  type: QuestionType;
  text: string;
  source: "starter" | "resume" | "job" | "own";
};

const STARTERS: Record<QuestionType, string[]> = {
  hr: [
    "Tell me about yourself.",
    "Why do you want this job?",
    "What do you know about our company?",
    "What are your strengths?",
    "What is one weakness you are working on?",
    "Why should we hire you?",
    "Where do you see yourself in three years?",
    "Why did you choose software development?",
    "What kind of work do you enjoy most?",
    "What motivates you on a difficult day?",
    "How do you handle pressure?",
    "Do you prefer working alone or in a team?",
    "What salary do you expect?",
    "When can you start?",
    "Are you willing to move to another city?",
    "How do you keep your skills up to date?",
    "What would your last teacher or manager say about you?",
    "Why is there a gap in your resume?",
    "What do you do outside work or study?",
    "Do you have any questions for us?",
  ],
  behavioural: [
    "Tell me about a time you solved a hard problem.",
    "Tell me about a time you made a mistake. What did you do next?",
    "Describe a time you worked with a difficult teammate.",
    "Tell me about a time you had to learn something quickly.",
    "Describe a time you missed a deadline, or almost missed one.",
    "Tell me about a time you helped someone in your team.",
    "Describe a time you disagreed with someone about a technical choice.",
    "Tell me about a time you received criticism.",
    "Describe a goal you set and reached.",
    "Tell me about a time you had too much work.",
    "Describe a time you explained something technical to a non-technical person.",
    "Tell me about a time you took the lead.",
    "Describe a time when the requirements changed suddenly.",
    "Tell me about a time you failed at something.",
    "Describe a time you had to make a decision without enough information.",
    "Tell me about a time you improved how something was done.",
    "Describe a time you had to ask for help.",
    "Tell me about a time you were proud of your work.",
    "Describe a time you dealt with an unhappy user or customer.",
    "Tell me about a time you stayed with a problem others gave up on.",
  ],
  project: [
    "Explain your favourite project to someone who has never seen it.",
    "What problem does your main project solve?",
    "What was your part in the project?",
    "What was the hardest bug you fixed in a project?",
    "Why did you choose the technologies in your project?",
    "How did you design the database for your project?",
    "How did you test your project?",
    "What would you change if you built it again?",
    "How would your project handle a hundred times more users?",
    "What did real users say about your project?",
  ],
  technical: [
    "What happens when you type a web address and press Enter?",
    "What is the difference between SQL and NoSQL databases?",
    "What is a REST API?",
    "How does sign-in work in a web application?",
    "What is the difference between authentication and authorisation?",
    "How would you find out why a page is slow?",
    "What is an index in a database, and when is it useful?",
    "How do you use Git when you work in a team?",
    "What does asynchronous code mean?",
    "How do you keep a web application secure?",
  ],
};

export const STARTER_QUESTIONS: Question[] = QUESTION_TYPES.flatMap((type) =>
  STARTERS[type].map((text, i) => ({ id: `starter-${type}-${i + 1}`, type, text, source: "starter" as const })),
);

/** Text in one plain form, for finding duplicates and checking quotes. */
export const plainText = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
