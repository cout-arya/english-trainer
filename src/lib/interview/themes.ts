/** Eight stories that answer most "Tell me about a time" questions. */
export const THEMES = [
  { id: "problem", name: "A hard problem I solved", question: "Tell me about a time you solved a hard problem.", hint: "What was wrong, what did you try, and what worked?" },
  { id: "mistake", name: "A mistake I learned from", question: "Tell me about a time you made a mistake. What did you do next?", hint: "Choose a real mistake that you repaired." },
  { id: "team", name: "A difficult teammate", question: "Describe a time you worked with a difficult teammate.", hint: "Be kind about the other person. Talk about what you did." },
  { id: "learning", name: "Something I learned quickly", question: "Tell me about a time you had to learn something quickly.", hint: "Why did you need it, and how did you learn it?" },
  { id: "lead", name: "A time I took the lead", question: "Tell me about a time you took the lead.", hint: "A college event or a small group counts too." },
  { id: "pressure", name: "Work under pressure", question: "Tell me about a time you had too much work.", hint: "A deadline, an exam week or a busy day." },
  { id: "help", name: "Someone I helped", question: "Tell me about a time you helped someone in your team.", hint: "What did they need, and what changed for them?" },
  { id: "proud", name: "Work I am proud of", question: "Tell me about a time you were proud of your work.", hint: "Say what you made and who used it." },
] as const;

export type Theme = (typeof THEMES)[number];
export const findTheme = (id: string): Theme | undefined => THEMES.find((theme) => theme.id === id);

/** Six ready stories cover most interviews. */
export const STORIES_GOAL = 6;
