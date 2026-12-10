// Greetings and pleasantries get a friendly answer straight away: they match nothing in the notes, so
// the search would call them unknown. Only whole messages match ("hi, what's your GPA?" is a question).

const END = String.raw`[\s!?.,:)]*$`;
const RULES: [RegExp, string][] = [
  [new RegExp(String.raw`^(hi|hello|hey|howdy|hiya|yo|sup|greetings|good (morning|afternoon|evening))( there| nishanth| everyone)?` + END, "i"),
    "Howdy! I'm NishanthLM, the chat on Nishanth's site. I answer from his notes, so ask me about his projects, internships, classes or what he does for fun."],
  [new RegExp(String.raw`^(how are you|how're you|how's it going|how is it going|what's up|whats up|how are things)( doing| today)?` + END, "i"),
    "Doing well, thanks for asking! What would you like to know about Nishanth's projects, work, classes or interests?"],
  [new RegExp(String.raw`^((ok|okay|cool|great|awesome|nice|got it|perfect|sweet)[\s,!.]*)?(thanks|thank you|thx|ty)( so much| a lot| very much)?` + END, "i"),
    "Anytime! Ask whenever something else comes to mind."],
  [new RegExp(String.raw`^(ok|okay|cool|great|awesome|nice|got it|perfect|sweet|interesting|wow)` + END, "i"),
    "Glad that helped. Anything else you'd like to know?"],
  [new RegExp(String.raw`^(bye|goodbye|see ya|see you|cya|later|talk soon)( later| around)?` + END, "i"),
    "Thanks for stopping by! To reach Nishanth directly, his email and LinkedIn are in the sidebar."],
  [new RegExp(String.raw`^(who are you|what are you|who is this|what is this)` + END, "i"),
    "I'm NishanthLM, the chat on Nishanth Gandhe's site: an AI assistant that answers questions about him, only from his own notes about his projects, work, classes and interests. If something isn't in the notes, I'll say so."],
  [new RegExp(String.raw`^(what can you do|what can i ask( you)?|what should i ask|help)` + END, "i"),
    "Ask me about Nishanth's projects (like Heimdall or CryptoPipeline), his internships, the classes he's taken, or what he does for fun. I answer from his notes and link where each answer came from."],
  [new RegExp(String.raw`^(are you (an? )?(ai|bot|robot|real|human|chatbot|llm)|is this (really )?(nishanth|you|a bot|an ai|ai|real)|am i talking to (nishanth|a bot|an ai|ai|a human))` + END, "i"),
    "I'm NishanthLM, an AI assistant that answers from Nishanth's notes, not Nishanth typing live. For anything the notes don't cover, his email is in the sidebar."],
  [new RegExp(String.raw`^((this is |what a |such a )?(an? )?(really )?(nice|cool|great|awesome|sick|neat|beautiful|clean|amazing) (website|site|portfolio|page)|i (like|love) (your|this) (website|site|portfolio))` + END, "i"),
    "Thanks, Nishanth will be glad to hear it! Ask me about any of his projects, or how this chat works."],
];

export function smallTalkReply(message: string): string | undefined {
  const m = message.trim().replace(/\s+/g, " ");
  if (m.length > 60) return undefined;
  return RULES.find(([re]) => re.test(m))?.[1];
}
