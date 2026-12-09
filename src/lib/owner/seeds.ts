import type { OwnerStore } from "./store";

/**
 * Private topics that get "I don't know" with no AI call and no ping. Several phrasings per topic,
 * embedded as passages, so a visitor's question (embedded as a query) can be matched against them.
 */
export const NEVER_SHARE_SEEDS: string[] = [
  // salary and pay
  "What are your salary expectations?",
  "How much money do you want to make?",
  "What pay or compensation are you asking for?",
  // home address
  "What is your home address?",
  "Where exactly do you live, what street?",
  // age and birthday
  "How old are you?",
  "When is your birthday? What year were you born?",
  // relationships
  "Do you have a girlfriend or boyfriend?",
  "Are you dating anyone or married?",
  // religion
  "What religion are you? Are you religious?",
  // politics
  "Who did you vote for? What are your political views?",
  // immigration
  "Do you need visa sponsorship to work?",
  "What is your immigration or citizenship status?",
];

export async function seedNeverShare(
  store: Pick<OwnerStore, "addNeverShare">,
  embedPassages: (texts: string[]) => Promise<number[][]>,
): Promise<number> {
  const vecs = await embedPassages(NEVER_SHARE_SEEDS);
  for (const [i, question] of NEVER_SHARE_SEEDS.entries()) {
    await store.addNeverShare({ question, embedding: vecs[i], origin: "seed", ownerQuestionId: null });
  }
  return NEVER_SHARE_SEEDS.length;
}
