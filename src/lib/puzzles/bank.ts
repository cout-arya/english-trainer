/** Puzzles that everyone can get. Each one has a single right answer. */

/** Chosen when the sentence is right without another word. */
export const NOTHING = "no word needed";

export type Gap = { id: string; rule: string; text: string; answer: string; wrong: string[]; why: string };

const gap = (rule: string, text: string, answer: string, wrong: string[], why: string) => ({ rule, text, answer, wrong, why });

export const GAPS: Gap[] = [
  gap("past tense", "Yesterday I ___ to my friend's house.", "went", ["go", "gone"], "Yesterday is over, so “go” becomes “went”."),
  gap("for or since", "I have been working here ___ three years.", "for", ["since", "from"], "Use “for” with a length of time, such as three years."),
  gap("a or an", "My sister is ___ engineer.", "an", ["a", NOTHING], "Use “an” before a word that begins with a vowel sound."),
  gap("day and time words", "My interview is ___ Monday.", "on", ["in", "at"], "Use “on” with days."),
  gap("after did", "Did you ___ the email?", "get", ["got", "getting"], "“Did” already shows the past, so the next word stays simple."),
  gap("one of", "One of my ___ lives in Delhi.", "friends", ["friend", "friendly"], "“One of” means one from a group, so the group is plural."),
  gap("words that go together", "I ___ a mistake in the report.", "made", ["did", "done"], "In English we make a mistake. We do not do one."),
  gap("have for owning", "I ___ two brothers.", "have", ["am having", "has"], "For family and things you own, say “I have”."),
  gap("for or since", "I have lived here ___ 2019.", "since", ["for", "from"], "Use “since” with the time when something began."),
  gap("extra word", "We discussed ___ the problem.", NOTHING, ["about", "on"], "“Discuss” already means “talk about”, so it needs no other word."),
  gap("comparing", "This phone is ___ than my old one.", "better", ["more better", "good"], "“Better” already means “more good”."),
  gap("everyone", "Everyone ___ ready to go.", "is", ["are", "were being"], "“Everyone” is treated as one person, so use “is”."),
  gap("the", "It was ___ best day of my life.", "the", ["a", NOTHING], "There is only one best day, so use “the”."),
  gap("after enjoy", "I enjoy ___ with children.", "working", ["to work", "work"], "After “enjoy”, use the -ing form."),
  gap("day and time words", "I start work ___ nine o'clock.", "at", ["on", "in"], "Use “at” with a clock time."),
  gap("things you cannot count", "She gave me some good ___.", "advice", ["advices", "advises"], "“Advice” has no plural form."),
  gap("happening now", "Please wait, I ___ talking to my mother.", "am", ["is", "have"], "It is happening now, so use “am”."),
  gap("he, she, it", "She ___ not eat meat.", "does", ["do", "is"], "With he, she and it, use “does”."),
  gap("questions inside sentences", "Could you tell me where ___?", "the bank is", ["is the bank", "bank is"], "Inside a longer question, the order is like a normal sentence."),
  gap("good at", "She is good ___ cooking.", "at", ["in", "of"], "We say “good at” something."),
  gap("plans with when", "I will call you when I ___ home.", "reach", ["will reach", "reached"], "After “when”, talk about the future with the simple form."),
  gap("the", "___ sun was very strong today.", "The", ["A", "An"], "There is only one sun, so use “the”."),
  gap("much or many", "How ___ money do you need?", "much", ["many", "few"], "Money cannot be counted one by one, so use “much”."),
  gap("going home", "I went ___ home after class.", NOTHING, ["to", "in"], "Say “go home”, without “to”."),
  gap("used to", "I am used to ___ early.", "waking up", ["wake up", "woke up"], "After “I am used to”, use the -ing form."),
  gap("started before, true now", "I ___ him since school.", "have known", ["know", "am knowing"], "It began in the past and is still true, so use “have known”."),
  gap("interested in", "I am interested ___ design.", "in", ["on", "at"], "We say “interested in” something."),
  gap("the most", "It was the ___ exam of my life.", "hardest", ["harder", "most hardest"], "For the top one of all, add -est."),
  gap("a or an", "He is studying at ___ university in Pune.", "a", ["an", NOTHING], "“University” begins with a “you” sound, so use “a”."),
  gap("he, she, it", "My father ___ up at six every day.", "wakes", ["wake", "waking"], "With he, she and it, the word gets an -s."),
  gap("depend on", "It depends ___ the weather.", "on", ["of", "in"], "We say “depend on” something."),
  gap("bored or boring", "The film was very ___, so I fell asleep.", "boring", ["bored", "bore"], "The film is boring. The person who watches it is bored."),
  gap("after want", "I want ___ a new skill.", "to learn", ["learning", "learn"], "After “want”, use “to” and the simple word."),
  gap("there is, there are", "There ___ many people at the station yesterday.", "were", ["was", "are"], "Many people were there in the past, so use “were”."),
  gap("marry", "She married ___ my cousin last year.", NOTHING, ["with", "at"], "Say “marry someone”, without “with”."),
  gap("in the middle of something", "When you called, I ___ dinner.", "was cooking", ["am cooking", "have cooked"], "You were in the middle of it in the past, so use “was cooking”."),
  gap("explain to", "He explained ___ me how it works.", "to", [NOTHING, "for"], "We explain something to someone."),
  gap("day and time words", "I was born ___ 2001.", "in", ["on", "at"], "Use “in” with years and months."),
  gap("after did", "I didn't ___ any breakfast today.", "eat", ["ate", "eaten"], "“Didn't” already shows the past, so the next word stays simple."),
  gap("wait for", "I am waiting ___ the bus.", "for", ["to", "of"], "We wait for something."),
  gap("look forward to", "I look forward to ___ you.", "meeting", ["meet", "met"], "After “look forward to”, use the -ing form."),
  gap("words that go together", "Can you ___ me a favour?", "do", ["make", "give"], "In English we do someone a favour."),
  gap("a or an", "I waited for ___ hour.", "an", ["a", NOTHING], "The h in “hour” is silent, so it begins with a vowel sound."),
  gap("plans with if", "If it rains tomorrow, we ___ stay at home.", "will", ["would have", "are"], "For a real plan, use “if” and then “will”."),
  gap("telling someone", "My mother told me ___ early.", "to come", ["come", "coming"], "Say “tell someone to do something”."),
  gap("day and time words", "I usually study ___ the morning.", "in", ["at", "on"], "Say “in the morning”."),
  gap("knowing and understanding", "I ___ what you mean.", "understand", ["am understanding", "understands"], "“Understand” is not used with -ing here."),
  gap("news with a result", "He ___ his keys, so he can't get in.", "has lost", ["lose", "is losing"], "It happened before now and still matters, so use “has lost”."),
].map((g, i) => ({ id: `g${i + 1}`, ...g }));

export type Slip = { id: string; rule: string; said: string; better: string; reason: string; also?: string[] };

const slip = (rule: string, said: string, better: string, reason: string, also?: string[]) => ({ rule, said, better, reason, also });

/** Mistakes that many people in India make, for learners with few of their own. */
export const SLIPS: Slip[] = [
  slip("have for owning", "I am having two brothers", "I have two brothers", "For family and things you own, say “I have”."),
  slip("after did", "I didn't went there", "I didn't go there", "“Didn't” already shows the past, so use “go”."),
  slip("talking about work", "I am working here since two years", "I have been working here for two years", "It began in the past and goes on, so use “have been”. Use “for” with a length of time."),
  slip("extra word", "Let us discuss about the plan", "Let us discuss the plan", "“Discuss” already means “talk about”."),
  slip("knowing and understanding", "She is knowing the answer", "She knows the answer", "“Know” is not used with -ing."),
  slip("can or able to", "I can able to do it", "I am able to do it", "Use “can” or “able to”, not both.", ["i can do it"]),
  slip("order in questions", "Why you are late", "Why are you late", "In a question, “are” comes before “you”."),
  slip("said or told", "He told that he is busy", "He said that he is busy", "“Told” needs a person: “He told me”. Without a person, use “said”.", ["he told me that he is busy"]),
  slip("finished time", "I have seen him yesterday", "I saw him yesterday", "“Yesterday” is finished, so use the past: “saw”.", ["yesterday i saw him"]),
  slip("explain to", "Can you explain me this", "Can you explain this to me", "We explain something to someone."),
  slip("agree", "I am agree with you", "I agree with you", "“Agree” is an action word, so it does not need “am”."),
  slip("comparing", "This idea is more better", "This idea is better", "“Better” already means “more good”."),
  slip("liking and wanting", "I am not liking this food", "I don't like this food", "“Like” is not used with -ing here."),
  slip("news", "The news are good", "The news is good", "“News” ends in s, but it is treated as one thing."),
  slip("good at", "He is good in English", "He is good at English", "We say “good at” something."),
  slip("words that go together", "I did a small mistake", "I made a small mistake", "In English we make a mistake."),
  slip("saying your name", "Myself Asha and I live in Pune", "I am Asha and I live in Pune", "Begin with “I am” when you say your name."),
  slip("going home", "I went to home early", "I went home early", "Say “go home”, without “to”.", ["i went early home"]),
  slip("there is, there are", "There is many shops here", "There are many shops here", "Shops are more than one, so use “are”.", ["here there are many shops"]),
  slip("plans with if", "If I will get time I will call", "If I get time I will call", "After “if”, use the simple form.", ["i will call if i get time"]),
  slip("prefer", "I prefer tea than coffee", "I prefer tea to coffee", "We prefer one thing to another."),
  slip("everyone", "Everyone have a phone", "Everyone has a phone", "“Everyone” is treated as one person, so use “has”."),
  slip("used to", "I am used to wake up early", "I am used to waking up early", "After “I am used to”, use the -ing form."),
  slip("order in questions", "What you are doing now", "What are you doing now", "In a question, “are” comes before “you”."),
  slip("word order", "My all friends came", "All my friends came", "“All” comes before “my”."),
  slip("he, she, it", "He don't like tea", "He doesn't like tea", "With he, she and it, use “doesn't”."),
  slip("interested in", "I am interested to learn music", "I am interested in learning music", "We say “interested in” and then the -ing form."),
  slip("reply", "Please revert back to me today", "Please reply to me today", "“Revert” means to go back to an old state. Say “reply”.", ["please reply today to me"]),
].map((s, i) => ({ id: `m${i + 1}`, ...s }));

export type Order = { id: string; sentence: string; also?: string[]; why: string };

const order = (sentence: string, why: string, also?: string[]) => ({ sentence, why, also });

export const ORDERS: Order[] = [
  order("What time does the meeting start?", "After the question word comes “does”, and then the thing you ask about."),
  order("I have been learning English for two years.", "The length of time comes at the end."),
  order("How long have you been working here?", "In a question, “have” comes before “you”."),
  order("I would like to know more about this role.", "“Would like to” is a polite way to say “want to”."),
  order("Could you please repeat the question?", "“Could you please” is a polite way to begin.", ["could you repeat the question please", "please could you repeat the question"]),
  order("My brother is taller than me.", "The word “than” comes after the comparing word."),
  order("I am looking forward to meeting you.", "“Looking forward to” is followed by the -ing form."),
  order("There are many good restaurants near my house.", "How many comes first, then what kind."),
  order("He has never been to Mumbai.", "“Never” sits between “has” and “been”."),
  order("Do you know where the station is?", "Inside the longer question, “is” goes to the end."),
  order("It took me an hour to reach the office.", "Say “it took me” and then how long."),
  order("My favourite part was working with the team.", "First name the thing, then say what it was."),
  order("Can you tell me how much this costs?", "Inside the longer question, the order is like a normal sentence."),
  order("The bag was too heavy for me to carry.", "“Too heavy” comes before “for me”."),
  order("Why did you leave your last job?", "After “why” comes “did”, and then “you”."),
  order("My parents live in a small town.", "The size comes just before the thing."),
  order("She asked me where I lived.", "When you report a question, use the order of a normal sentence."),
  order("He is the person who helped me.", "“Who” joins the person to what they did."),
  order("My phone is not working properly.", "How it works comes at the end.", ["my phone is not properly working"]),
  order("I usually drink tea in the morning.", "“Usually” comes before the action.", ["in the morning i usually drink tea", "usually i drink tea in the morning"]),
  order("We had to change our plan because of the rain.", "The reason can come at the end.", ["because of the rain we had to change our plan"]),
  order("If it rains we will stay at home.", "“If” and “will” go in different halves.", ["we will stay at home if it rains"]),
  order("I was cooking when you called me.", "The longer action comes first here.", ["when you called me i was cooking"]),
  order("I have already finished my work.", "“Already” sits between “have” and “finished”.", ["i have finished my work already", "already i have finished my work"]),
  order("I learned a lot from that mistake.", "Say what you learned, then what it came from.", ["from that mistake i learned a lot"]),
  order("Let me think about that for a moment.", "This is a natural way to get time to think.", ["let me think for a moment about that"]),
  order("I enjoy watching films with my family.", "After “enjoy”, use the -ing form.", ["with my family i enjoy watching films"]),
  order("We went to the market yesterday.", "The time can come at the end or at the start.", ["yesterday we went to the market"]),
].map((o, i) => ({ id: `o${i + 1}`, ...o }));

export type Odd = { id: string; options: string[]; answer: string; why: string };

const odd = (answer: string, others: [string, string, string], why: string) => ({ answer, options: [...others, answer], why });

export const ODDS: Odd[] = [
  odd("upset", ["happy", "glad", "cheerful"], "The others all mean happy."),
  odd("road", ["bus", "train", "car"], "You can ride in all the others."),
  odd("eat", ["boil", "fry", "bake"], "The others are ways to cook."),
  odd("neighbour", ["cousin", "uncle", "sister"], "The others are family."),
  odd("hungry", ["rainy", "windy", "sunny"], "The others describe the weather."),
  odd("huge", ["tiny", "small", "little"], "The others all mean not big."),
  odd("listen", ["speak", "whisper", "shout"], "You use your voice for the others."),
  odd("suggestion", ["advice", "furniture", "information"], "You can say “suggestions”. The others never take an s."),
  odd("go", ["went", "saw", "ate"], "The others are about the past."),
  odd("tomorrow", ["yesterday", "last week", "two days ago"], "The others are in the past."),
  odd("keyboard", ["teammate", "manager", "customer"], "The others are people."),
  odd("finish", ["begin", "start", "open"], "The others are about the first moment of something."),
  odd("always", ["never", "rarely", "hardly ever"], "The others mean not often, or not at all."),
  odd("boy", ["children", "men", "people"], "The others are more than one person."),
  odd("energetic", ["tired", "sleepy", "exhausted"], "The others mean you need rest."),
  odd("good", ["better", "faster", "easier"], "The others compare two things."),
  odd("plate", ["breakfast", "lunch", "dinner"], "The others are meals."),
  odd("earn", ["buy", "spend", "pay"], "With the others, money goes out."),
  odd("rude", ["polite", "kind", "helpful"], "The others are good ways to treat people."),
  odd("was", ["is", "am", "are"], "The others are about now."),
  odd("office", ["salary", "bonus", "wages"], "The others are money you get for work."),
  odd("friendly", ["quickly", "slowly", "carefully"], "“Friendly” describes a person. The others say how you do something."),
  odd("sofa", ["knife", "spoon", "fork"], "You eat with the others."),
  odd("problem", ["answer", "solution", "result"], "The others come at the end of the work."),
].map((o, i) => ({ id: `${i + 1}`, ...o }));
