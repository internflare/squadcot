import type { Handover, KnowledgeDoc, OnboardingGuide, OnboardingItem } from "@/polymet/lib/types";

/** Live knowledge-base, onboarding and handover data, hydrated from squadcot-service. */
export const docs: KnowledgeDoc[] = [];
export const onboardingGuides: OnboardingGuide[] = [];
export const myOnboarding: OnboardingItem[] = [];
export const handovers: Handover[] = [];

/** Collection facets derived from the documents the member can see. */
export const collections: { id: string; count: number }[] = [];

export function syncKnowledgeData(next: { docs?: KnowledgeDoc[]; onboardingGuides?: OnboardingGuide[]; myOnboarding?: OnboardingItem[]; handovers?: Handover[] }) {
  if (next.docs) { docs.length = 0; docs.push(...next.docs); }
  if (next.onboardingGuides) { onboardingGuides.length = 0; onboardingGuides.push(...next.onboardingGuides); }
  if (next.myOnboarding) { myOnboarding.length = 0; myOnboarding.push(...next.myOnboarding); }
  if (next.handovers) { handovers.length = 0; handovers.push(...next.handovers); }
  const counts = new Map<string, number>();
  for (const doc of docs) counts.set(doc.collection, (counts.get(doc.collection) ?? 0) + 1);
  collections.length = 0;
  for (const [id, count] of counts) collections.push({ id, count });
}
